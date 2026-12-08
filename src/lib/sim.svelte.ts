import { Keyer } from './keyer.svelte';
import { CHAR_WPM, farnsworth, schedule } from './morse';
import {
	answerScript,
	codesForText,
	isCallsign,
	parseCopy,
	randomStation,
	sentReport,
	utcTime,
	type LogEntry,
	type LogField,
	type Them,
	type Turn
} from './qso';
import { LEAD_MS, Tone } from './tone';

const SETUP_KEY = 'morse-tap-qso';
const LOG_KEY = 'morse-tap-qso-log';

export const SPEEDS = [5, 8, 10, 12, 15, 18];
export const NOISE = ['OFF', 'LOW', 'HIGH'] as const;
const NOISE_LEVEL = [0, 0.35, 0.9];

export interface Setup {
	call: string;
	name: string;
	qth: string;
	/** Overall speed in words per minute; letters play at 18 or faster. */
	wpm: number;
	noise: number;
	/** Show what to send in each checklist line. */
	prompts: boolean;
}

const DEFAULTS: Setup = { call: '', name: '', qth: '', wpm: 8, noise: 1, prompts: true };

export const FIELDS: LogField[] = ['call', 'rst', 'name', 'qth'];

function read<T>(key: string, fallback: T): T {
	try {
		return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback;
	} catch {
		return fallback;
	}
}

function write(key: string, value: unknown) {
	try {
		localStorage.setItem(key, JSON.stringify(value));
	} catch {
		/* storage unavailable */
	}
}

type Fields = Record<LogField, string>;
const emptyFields = (): Fields => ({ call: '', rst: '', name: '', qth: '' });

export class Sim {
	phase = $state<'setup' | 'on' | 'log'>('setup');
	setup = $state<Setup>({ ...DEFAULTS });
	log = $state<LogEntry[]>([]);

	them = $state<Them | null>(null);
	turns = $state<Turn[]>([]);
	turnI = $state(0);
	turn = $derived(this.turns[this.turnI] as Turn | undefined);

	/** Your copy of their current transmission. */
	copy = $state('');
	/** Your log for this contact, filled from your copy or by hand. */
	fields = $state<Fields>(emptyFields());
	playing = $state(false);
	/** True while their tone is sounding, for the receive light. */
	toneOn = $state(false);
	repeats = $state(0);
	/** The finished contact, shown on the log screen. */
	result = $state<{
		entry: LogEntry;
		truth: Them;
		fields: Fields;
		repeats: number;
		secs: number;
	} | null>(null);

	tone = new Tone();
	keyer = new Keyer(this.tone);

	#edited = new Set<LogField>();
	#sendScores: number[] = [];
	#started = 0;
	#timers: ReturnType<typeof setTimeout>[] = [];

	/** Call once in the browser. */
	init() {
		this.setup = { ...DEFAULTS, ...read(SETUP_KEY, {}) };
		this.log = read(LOG_KEY, []);
	}

	get ready(): boolean {
		const s = this.setup;
		return isCallsign(s.call) && !!s.name && !!s.qth;
	}

	/** Goes on air: a new station calls CQ. */
	start() {
		if (!this.ready) return;
		this.tone.unlock();
		write(SETUP_KEY, this.setup);
		const me = { call: this.setup.call, name: this.setup.name, qth: this.setup.qth };
		this.them = randomStation(me.call);
		this.turns = answerScript(me, this.them);
		this.turnI = 0;
		this.repeats = 0;
		this.fields = emptyFields();
		this.#edited = new Set();
		this.#sendScores = [];
		this.#started = Date.now();
		this.result = null;
		this.phase = 'on';
		this.#beginTurn();
	}

	#beginTurn() {
		this.#stopPlay();
		this.keyer.reset();
		this.copy = '';
		const t = this.turn;
		if (!t) return;
		if (t.who === 'them') {
			this.keyer.onword = undefined;
			this.#timers.push(setTimeout(() => this.play(), 700));
		} else {
			// Sending the "over" prosign ends your turn, as it would on the air.
			const i = this.turnI;
			this.keyer.onword = (words) => {
				if (this.turnI === i && t.over.includes(words.at(-1) ?? ''))
					this.#timers.push(setTimeout(() => this.turnI === i && this.done(), 500));
			};
		}
	}

	/** Plays their transmission. */
	play() {
		const t = this.turn;
		if (t?.who !== 'them') return;
		this.#stopPlay();
		const timing = farnsworth(Math.max(CHAR_WPM, this.setup.wpm), this.setup.wpm);
		const { beeps, total } = schedule(codesForText(t.text), timing);
		this.tone.play(beeps, NOISE_LEVEL[this.setup.noise] ?? 0);
		this.playing = true;
		const at = (ms: number, f: () => void) => this.#timers.push(setTimeout(f, LEAD_MS + ms));
		for (const b of beeps) {
			at(b.at, () => (this.toneOn = true));
			at(b.at + b.len, () => (this.toneOn = false));
		}
		at(total + 200, () => (this.playing = false));
	}

	/** Asks for a repeat (AGN). */
	again() {
		this.tone.unlock();
		this.repeats++;
		this.play();
	}

	setCopy(v: string) {
		this.copy = v.toUpperCase();
		const t = this.turn;
		if (t?.who !== 'them') return;
		const found = parseCopy(this.copy);
		for (const f of t.fields) if (!this.#edited.has(f) && found[f]) this.fields[f] = found[f]!;
	}

	setField(f: LogField, v: string) {
		this.fields[f] = v.toUpperCase().trim();
		this.#edited.add(f);
	}

	/** Ends the current turn: your copy is done, or your transmission is finished. */
	done() {
		const t = this.turn;
		if (!t) return;
		if (t.who === 'me') {
			const words = this.keyer.words;
			if (t.checks.some((c) => c.label === 'REPORT')) this.#sentRst = sentReport(words) ?? '';
			this.#sendScores.push(t.checks.filter((c) => c.ok(words)).length / t.checks.length);
		}
		this.turnI++;
		if (this.turnI >= this.turns.length) this.#finish();
		else this.#beginTurn();
	}

	#sentRst = '';

	#finish() {
		this.#stopPlay();
		this.keyer.reset();
		const them = this.them!;
		const right = FIELDS.filter((f) => this.fields[f] === them[f]).length;
		const avg = this.#sendScores.reduce((a, b) => a + b, 0) / (this.#sendScores.length || 1);
		const entry: LogEntry = {
			utc: utcTime(),
			call: this.fields.call || '?',
			sent: this.#sentRst || '?',
			rcvd: this.fields.rst || '?',
			name: this.fields.name || '?',
			qth: this.fields.qth || '?',
			copy: Math.round((right / FIELDS.length) * 100),
			sending: Math.round(avg * 100)
		};
		this.log = [entry, ...this.log].slice(0, 50);
		write(LOG_KEY, this.log);
		this.result = {
			entry,
			truth: them,
			fields: { ...this.fields },
			repeats: this.repeats,
			secs: Math.round((Date.now() - this.#started) / 1000)
		};
		this.phase = 'log';
	}

	/** Leaves the contact and goes back to setup. */
	offAir() {
		this.#stopPlay();
		this.keyer.reset();
		this.phase = 'setup';
	}

	#stopPlay() {
		this.tone.cancel();
		this.#timers.forEach(clearTimeout);
		this.#timers = [];
		this.playing = false;
		this.toneOn = false;
	}
}

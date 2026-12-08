import { charsUnlocked, isFree, lessonAt } from './course';
import {
	ALL_CHARS,
	CHAR_WPM,
	DASH_MS,
	DECODE,
	GAP_MS,
	LEVELS,
	LISTEN,
	LISTEN_TEST,
	MORSE,
	NLESSONS,
	ORDER,
	PASS,
	PRACTICE,
	TEST,
	WARMUP,
	codesOf,
	dayKey,
	farnsworth,
	isPrefix,
	listenWpm,
	makeWord,
	needsWarmup,
	schedule,
	warmupLetters
} from './morse';
import type { Signal } from './signals';
import { LEAD_MS, Tone } from './tone';

const STORAGE_KEY = 'morse-tap-v2';
const PRACTICE_KEY = 'morse-tap-practice';

/** Session lengths offered for timed practice, in minutes. */
export const PRACTICE_MINUTES = [1, 2, 5, 10];

export type PracticeMode = 'send' | 'listen' | 'both';

export interface PracticePrefs {
	letters: string[];
	minutes: number;
	mode: PracticeMode;
	/** Replays per heard word; null is unlimited. */
	replays: number | null;
	hints: boolean;
	/** Speed as a percentage of normal, 50 to 100. */
	speed: number;
}

const PRACTICE_DEFAULTS: Omit<PracticePrefs, 'letters'> = {
	minutes: 2,
	mode: 'both',
	replays: 1,
	hints: false,
	speed: 100
};

type Round = 'prac' | 'test' | 'listen' | 'listenTest';

export type Step =
	| { type: 'intro'; letter: string }
	/** A practice, test or listening round; signal lessons give each one a signal. */
	| { type: Round; item?: Signal }
	/** Meeting a signal (lesson intro or guide drill), all helpers on. */
	| { type: 'sig'; item: Signal };

/** Tests always run at "Blind letters" or harder: no code, no chart, no hints. */
const testLevel = (level: number) => Math.max(3, level);

export type Overlay =
	| { kind: 'welcome'; savedLesson: number | null; warmup: boolean }
	| { kind: 'warmupIntro'; heard: number; sent: number; letters: string[] }
	| { kind: 'warmupEnd'; pct: number; lesson: number }
	| {
			kind: 'lessonIntro';
			title: string;
			fresh: string[];
			items: Signal[];
			blurb?: string;
			repeat: boolean;
	  }
	| { kind: 'win'; word: string; pts: number; meaning?: string }
	| { kind: 'testIntro'; heard: number; sent: number }
	| { kind: 'lessonEnd'; pass: boolean; pct: number; practicePct: number | null; lesson: number }
	| { kind: 'drillEnd'; drillKind: string }
	| {
			kind: 'practiceEnd';
			words: number;
			heardPct: number | null;
			sentPct: number | null;
	  };

interface Drill {
	kind: string;
	list: Signal[];
}

interface Saved {
	lesson: number;
	score: number;
	/** The last day a session was started, so a new day opens with a warm-up. */
	day?: string;
	/** The furthest lesson unlocked. Going back to an earlier lesson doesn't lose it. */
	best?: number;
}

export class Game {
	/** The timed practice session in progress, if any. */
	#practice = $state<(PracticePrefs & { words: number }) | null>(null);

	// Progress
	lesson = $state(1);
	score = $state(0);
	known = $state<string[]>([]);
	fresh = $state<string[]>([]);

	// Current step
	step = $state<Step | null>(null);
	word = $state('');
	idx = $state(0);
	lvl = $state(0);
	meaning = $state('');
	/** The signal being keyed or heard, in signal lessons and drills. */
	item = $state<Signal | null>(null);
	/** Answers to pick from while listening in a signal lesson; otherwise the known letters. */
	options = $state<string[] | null>(null);
	roundLabel = $state('Lesson 1');
	levelLabel = $state('');

	// Keying
	seq = $state('');
	ghost = $state('');
	pressing = $state(false);
	dashing = $state(false);
	busy = $state(true);
	flash = $state<{ text: string; ok: boolean } | null>(null);
	shakeCount = $state(0);

	// Helpers
	hinting = $state(false);
	wordHidden = $state(false);
	/** Bumped every step, so the chart can restart its fade. */
	stepCount = $state(0);

	// UI
	overlay = $state<Overlay | null>(null);
	guideOpen = $state(false);
	practiceOpen = $state(false);
	lessonsOpen = $state(false);
	/** The furthest lesson unlocked; every lesson before it is done. */
	best = $state(1);
	/** Seconds left in a timed practice session. */
	timeLeft = $state(0);
	muted = $state(false);

	/** The code typed so far, plus the dot or dash being held. */
	live = $derived(this.seq + this.ghost);

	/** What the big letter next to the live code shows. */
	liveText = $derived.by(() => {
		const s = this.live;
		if (!s) return '';
		const code = this.item?.code;
		if (code) return s === code ? this.item!.label : code.startsWith(s) ? '…' : '?';
		return DECODE[s] ?? (isPrefix(s) ? '…' : '?');
	});

	/** True during the end-of-lesson test (sent or heard): no helpers, no hints. */
	testing = $derived(this.step?.type === 'test' || this.step?.type === 'listenTest');

	/** True while copying by ear: the app sends, you pick the letters. */
	listening = $derived(this.step?.type === 'listen' || this.step?.type === 'listenTest');

	/** Replays left in a heard test word; practice has no limit. */
	playsLeft = $state(Infinity);

	/** Hints are off in tests, unless timed practice was set up with them. */
	hintsAllowed = $derived(!this.testing || !!this.#practice?.hints);

	hintLabel = $derived(
		!this.hintsAllowed
			? 'No hints'
			: this.#practice
				? 'Hint −5'
				: this.lvl >= 1 && (this.step?.type === 'prac' || this.step?.type === 'listen')
					? 'Hint −5'
					: 'Hint'
	);

	/** A prosign or other single run that is keyed as one unit. */
	proCode = $derived(this.item?.code);

	#steps: Step[] = [];
	#stepI = 0;
	#lc = 0;
	#lw = 0;
	#tc = 0;
	#tw = 0;
	/** Test letters copied by ear, also counted in #tc and #tw. */
	#hc = 0;
	#hw = 0;
	#testAnnounced = false;
	#skipIntro = false;
	#used = new Set<string>();
	#drill = $state<Drill | null>(null);
	/** The current signal lesson's signals; empty in letter lessons. */
	#items = $state<Signal[]>([]);
	/** Letters lock in after this many dots and dashes: the longest code in play. */
	#maxLen = 4;
	#warmup = false;
	#lastPractice: PracticePrefs | null = null;
	#tick?: ReturnType<typeof setInterval>;
	#wasBusy = false;
	#t0 = 0;
	#tone = new Tone();
	#holdT?: ReturnType<typeof setTimeout>;
	#gapT?: ReturnType<typeof setTimeout>;
	#hintT?: ReturnType<typeof setTimeout>;
	#wordT?: ReturnType<typeof setTimeout>;
	#flashT?: ReturnType<typeof setTimeout>;
	#playT: ReturnType<typeof setTimeout>[] = [];

	constructor() {
		const L = lessonAt(1);
		if (L.kind === 'chars') {
			this.known = L.known;
			this.fresh = L.fresh;
		}
		this.overlay = { kind: 'welcome', savedLesson: null, warmup: false };
	}

	/** Call once in the browser: reads saved progress. */
	init() {
		const s = this.#load();
		this.overlay = {
			kind: 'welcome',
			savedLesson: s && s.lesson > 1 ? s.lesson : null,
			warmup: needsWarmup(s, dayKey())
		};
	}

	// ---------- persistence ----------

	#save() {
		try {
			const saved: Saved = {
				lesson: this.lesson,
				score: this.score,
				day: dayKey(),
				best: this.best
			};
			localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
		} catch {
			/* storage unavailable */
		}
	}

	#load(): Saved | null {
		try {
			const s = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
			if (s && s.lesson > 0) return s;
		} catch {
			/* storage unavailable */
		}
		return null;
	}

	/** Picks up saved progress, with a warm-up first if requested. */
	continueSaved(warmup = false) {
		const s = this.#load();
		this.#restore(s);
		// Stamp today so skipping, or leaving mid-warm-up, doesn't ask again until tomorrow.
		this.#save();
		if (warmup) this.#startWarmup();
		else this.showLessonIntro();
	}

	#restore(s: Saved | null) {
		this.lesson = s?.lesson ?? 1;
		this.score = s?.score ?? 0;
		this.best = Math.max(s?.best ?? 1, this.lesson);
	}

	/** Sheets opened from the welcome card load saved progress first, so it isn't lost. */
	#restoreIfWelcome() {
		if (this.overlay?.kind === 'welcome') this.#restore(this.#load());
	}

	startOver() {
		this.lesson = 1;
		this.best = 1;
		this.score = 0;
		this.#save();
		this.showLessonIntro();
	}

	// ---------- key input ----------

	down() {
		if (this.busy || this.pressing || this.listening) return;
		// Your own keying takes over from any example still playing.
		this.#stopPlay();
		this.pressing = true;
		this.dashing = false;
		this.#t0 = performance.now();
		clearTimeout(this.#gapT);
		this.flash = null;
		this.ghost = '.';
		this.#tone.start();
		this.#holdT = setTimeout(() => {
			this.dashing = true;
			this.ghost = '-';
		}, DASH_MS);
	}

	up() {
		if (!this.pressing) return;
		this.pressing = false;
		this.dashing = false;
		clearTimeout(this.#holdT);
		this.#tone.stop();
		this.seq += performance.now() - this.#t0 >= DASH_MS ? '-' : '.';
		this.ghost = '';
		const max = this.proCode ? this.proCode.length : this.#maxLen;
		if (this.seq.length >= max) this.#commit();
		// A slower practice speed also gives you longer to finish each letter.
		else this.#gapT = setTimeout(() => this.#commit(), GAP_MS / this.#speed);
	}

	toggleMute() {
		this.muted = !this.muted;
		this.#tone.muted = this.muted;
		if (this.muted) this.#tone.cancel();
	}

	hint() {
		if (this.busy || !this.hintsAllowed) return;
		if (
			this.#practice ||
			(this.lvl >= 1 && (this.step?.type === 'prac' || this.step?.type === 'listen'))
		)
			this.#hints++;
		this.hinting = true;
		clearTimeout(this.#hintT);
		this.#hintT = setTimeout(() => (this.hinting = false), 3000);
		// Listening hint: play the current letter (or whole signal) again, showing its code.
		if (this.listening)
			this.#play(this.options ? this.#codes() : [MORSE[this.word[this.idx]]], true);
	}

	// ---------- listening ----------

	/**
	 * Plays text as Morse. Listening is by ear only; visuals (the live display and chart
	 * following the tones) are just for a hint.
	 */
	#play(codes: string[], visuals: boolean) {
		this.#stopPlay();
		const sp = this.#speed;
		const timing = farnsworth(CHAR_WPM * sp, listenWpm(this.lesson) * sp);
		const { beeps, ends } = schedule(codes, timing);
		this.#tone.play(beeps);
		if (!visuals) return;
		const at = (ms: number, f: () => void) => this.#playT.push(setTimeout(f, LEAD_MS + ms));
		for (const b of beeps) at(b.at, () => (this.seq = codes[b.letter].slice(0, b.el + 1)));
		for (const e of ends) at(e + 150, () => (this.seq = ''));
	}

	/** The codes for the current word: a prosign is one run, anything else letter by letter. */
	#codes(): string[] {
		return this.item?.code ? [this.item.code] : codesOf(this.word);
	}

	/** Counts a right or wrong letter (or signal) towards practice or test accuracy. */
	#count(ok: boolean) {
		const t = this.step?.type;
		if (t === 'prac' || t === 'listen') {
			if (ok) this.#lc++;
			else this.#lw++;
		} else if (t === 'test' || t === 'listenTest') {
			if (ok) this.#tc++;
			else this.#tw++;
			if (t === 'listenTest') {
				if (ok) this.#hc++;
				else this.#hw++;
			}
		}
	}

	#stopPlay() {
		this.#tone.cancel();
		this.#playT.forEach(clearTimeout);
		this.#playT = [];
		if (this.listening) this.seq = '';
	}

	/** Plays the word again. A heard test word can be replayed once. */
	replay() {
		if (this.busy || !this.listening || this.playsLeft <= 0) return;
		this.playsLeft--;
		this.#tone.unlock();
		this.#play(this.#codes(), false);
	}

	/**
	 * Picks what was heard: the next letter of a word, or in a signal lesson the whole signal.
	 */
	answer(pick: string) {
		if (this.busy || !this.listening) return;
		const whole = this.options !== null;
		const ok = whole ? pick === this.word : pick === this.word.charAt(this.idx);
		this.#count(ok);
		if (ok) {
			this.idx = whole ? this.word.length : this.idx + 1;
			this.#showFlash(true, pick);
			if (this.idx === this.word.length) this.#win();
			return;
		}
		this.#showFlash(false, pick);
		this.#shake();
		// In practice, play what you missed again so you can hear the difference.
		if (this.step?.type === 'listen') {
			this.#stopPlay();
			const again = whole ? this.#codes() : [MORSE[this.word[this.idx]]];
			this.#playT.push(setTimeout(() => this.#play(again, false), 500));
		}
	}

	#hints = 0;

	#showFlash(ok: boolean, ch: string | null) {
		const text = this.lvl >= 3 ? (ok ? '✓' : '✕') : (ch ?? '✕');
		this.flash = { text, ok };
		clearTimeout(this.#flashT);
		this.#flashT = setTimeout(() => {
			if (!this.seq && !this.pressing) this.flash = null;
		}, 700);
	}

	#shake() {
		this.shakeCount++;
	}

	#commit() {
		const s = this.seq;
		this.seq = '';
		this.ghost = '';
		if (!s || this.busy) return;
		// A prosign is keyed as one run.
		const item = this.item;
		if (item?.code) {
			const ok = s === item.code;
			this.#count(ok);
			if (ok) {
				this.idx = this.word.length;
				this.#showFlash(true, item.label);
				this.#win();
			} else {
				this.#showFlash(false, null);
				this.#shake();
			}
			return;
		}

		const L = DECODE[s];
		const ok = !!L && L === this.word.charAt(this.idx);
		this.#count(ok);
		if (ok) {
			this.idx++;
			this.#showFlash(true, L);
			if (this.idx === this.word.length) this.#win();
		} else {
			this.#showFlash(false, L ?? null);
			this.#shake();
		}
	}

	// ---------- overlay ----------

	#showOverlay(o: Overlay) {
		this.busy = true;
		this.#stopPlay();
		clearTimeout(this.#gapT);
		this.overlay = o;
	}

	// ---------- lessons ----------

	#resetCounts() {
		this.#lc = this.#lw = this.#tc = this.#tw = this.#hc = this.#hw = 0;
	}

	#buildSteps() {
		this.#warmup = false;
		this.#stopPractice();
		const L = lessonAt(this.lesson);
		const items = L.kind === 'signals' ? L.items : [];
		this.#items = items;
		// The chart stays complete for signals; the letter strip is hidden for them.
		this.known = L.kind === 'signals' ? ORDER.slice() : [...L.known];
		this.fresh = L.kind === 'chars' ? [...L.fresh] : [];
		this.#used = new Set();
		const steps: Step[] = [];
		// Signals are dealt in shuffled rounds, so each comes up before any repeats.
		let deck: Signal[] = [];
		const deal = () => {
			if (!deck.length) deck = [...items].sort(() => Math.random() - 0.5);
			return deck.pop();
		};
		const add = (type: Round, n: number) => {
			for (let i = 0; i < n; i++) steps.push(items.length ? { type, item: deal() } : { type });
		};
		if (!this.#skipIntro) {
			for (const letter of this.fresh) steps.push({ type: 'intro', letter });
			for (const item of items) steps.push({ type: 'sig', item });
		}
		const free = isFree(this.lesson);
		// Hear it before sending it: copying by ear is the skill real operators use most.
		add('listen', LISTEN);
		add('prac', free ? 5 : PRACTICE);
		// Free play is already helper-free, so only real lessons end with a test.
		if (!free) {
			add('listenTest', LISTEN_TEST);
			add('test', TEST);
		}
		this.#steps = steps;
		this.#stepI = 0;
		this.#resetCounts();
		this.#testAnnounced = false;
	}

	showLessonIntro() {
		this.#buildSteps();
		this.seq = '';
		this.ghost = '';
		const L = lessonAt(this.lesson);
		this.roundLabel = L.name;
		this.levelLabel = this.#items.length
			? `${this.#items.length} new signals`
			: this.fresh.length
				? `New: ${this.fresh.join(' ')}`
				: 'All letters learned';
		this.#showOverlay({
			kind: 'lessonIntro',
			title: L.name,
			fresh: [...this.fresh],
			items: [...this.#items],
			blurb: L.kind === 'signals' ? L.blurb : undefined,
			repeat: this.#skipIntro
		});
	}

	nextStep() {
		// Timed practice never runs out of steps: it alternates hearing and sending.
		const p = this.#practice;
		if (p && this.#stepI >= this.#steps.length) {
			const heard = p.mode === 'listen' || (p.mode === 'both' && this.#steps.length % 2 === 0);
			this.#steps.push({ type: heard ? 'listenTest' : 'test' });
		}
		if (this.#stepI >= this.#steps.length) {
			if (this.#drill) this.#drillEnd();
			else if (this.#warmup) this.#warmupEnd();
			else this.#lessonEnd();
			return;
		}
		const isTest = (s: Step) => s.type === 'test' || s.type === 'listenTest';
		if (isTest(this.#steps[this.#stepI]) && !this.#testAnnounced) {
			this.#testAnnounced = true;
			this.step = null;
			this.levelLabel = 'Test · no helpers';
			this.#showOverlay({
				kind: 'testIntro',
				heard: this.#steps.filter((s) => s.type === 'listenTest').length,
				sent: this.#steps.filter((s) => s.type === 'test').length
			});
			return;
		}
		// Called from a button press, so the browser lets the audio start.
		this.#tone.unlock();
		this.#stopPlay();
		const step = this.#steps[this.#stepI++];
		this.step = step;
		const L = lessonAt(this.lesson);
		const item = step.type === 'intro' ? null : (step.item ?? null);
		this.item = item;
		if (step.type === 'intro') {
			this.word = step.letter.repeat(3);
			this.lvl = 0;
		} else if (step.type === 'sig') {
			this.word = step.item.label;
			this.lvl = 0;
		} else {
			if (item) this.word = item.label;
			else if (p || this.#warmup) {
				const n = p ? NLESSONS : Math.min(this.lesson, NLESSONS);
				this.word = makeWord(n, this.known, [], this.#used);
			} else
				this.word =
					L.kind === 'chars' ? L.make(this.#used) : makeWord(NLESSONS, this.known, [], this.#used);
			this.#used.add(this.word);
			this.lvl = isTest(step) ? testLevel(L.level) : L.level;
		}
		const meaning = item?.meaning ?? '';
		// Signal lessons: pick the whole signal when listening.
		this.options =
			this.#items.length && (step.type === 'listen' || step.type === 'listenTest')
				? this.#items.map((i) => i.label)
				: null;
		const inPlay = new Set([...this.known, ...this.word]);
		this.#maxLen = Math.max(4, ...[...inPlay].map((c) => MORSE[c]?.length ?? 0));
		this.idx = 0;
		this.seq = '';
		this.ghost = '';
		this.flash = null;
		this.#hints = 0;
		this.busy = false;
		clearTimeout(this.#wordT);
		clearTimeout(this.#hintT);

		const count = (f: (s: Step) => boolean) => this.#steps.filter(f).length;
		const done = (f: (s: Step) => boolean) => this.#steps.slice(0, this.#stepI).filter(f).length;
		const is = (t: Step['type']) => (s: Step) => s.type === t;
		const how = step.type === 'listenTest' || step.type === 'listen' ? 'listen' : 'send';
		if (step.type === 'intro') this.levelLabel = `Learn ${step.letter} · all helpers on`;
		else if (step.type === 'sig' && !this.#drill)
			this.levelLabel = `Learn ${step.item.label} · all helpers on`;
		else if (this.#practice)
			this.levelLabel = `${how === 'listen' ? 'Listen' : 'Send'} · no helpers`;
		else if (isTest(step) && this.#warmup)
			this.levelLabel = `Warm-up ${done(isTest)} of ${count(isTest)} · ${how} · no helpers`;
		else if (step.type === 'sig')
			this.levelLabel = `${this.#drill!.kind} · ${this.#stepI} of ${this.#steps.length}`;
		else if (isTest(step))
			this.levelLabel = `Test ${done(isTest)} of ${count(isTest)} · ${how} · no helpers`;
		else if (step.type === 'listen')
			this.levelLabel = `Listen ${done(is('listen'))} of ${count(is('listen'))} · ${LEVELS[this.lvl]}`;
		else
			this.levelLabel = `Practice ${done(is('prac'))} of ${count(is('prac'))} · ${LEVELS[this.lvl]}`;
		this.meaning = meaning;

		this.hinting = false;
		this.wordHidden = false;
		this.stepCount++;
		this.overlay = null;
		this.playsLeft = step.type !== 'listenTest' ? Infinity : p ? (p.replays ?? Infinity) : 1;
		if (this.listening) {
			this.#playT.push(setTimeout(() => this.#play(this.#codes(), false), 400));
		} else {
			// Meeting something new: play it once so you hear it before keying it.
			if (step.type === 'intro' || (step.type === 'sig' && !this.#drill)) {
				const codes = step.type === 'intro' ? [MORSE[step.letter]] : this.#codes();
				this.#playT.push(setTimeout(() => this.#play(codes, false), 400));
			}
			if (this.lvl >= 4) this.#wordT = setTimeout(() => (this.wordHidden = true), 4000);
		}
	}

	#win() {
		this.busy = true;
		clearTimeout(this.#gapT);
		clearTimeout(this.#wordT);
		this.#stopPlay();
		this.hinting = false;
		const step = this.step!;
		const helped = step.type === 'prac' || step.type === 'listen' || !!this.#practice;
		const penalty = helped && this.lvl >= 1 ? this.#hints * 5 : 0;
		const pts = Math.max(5, this.word.length * 10 - penalty);
		this.score += pts;
		const word = this.word;
		const meaning = this.item?.meaning;
		if (this.#practice) {
			// Timed practice keeps moving: no card between words.
			this.#practice.words++;
			const go = () => {
				if (!this.#practice || this.timeLeft <= 0) return;
				if (this.#sheetOpen) this.#wordT = setTimeout(go, 300);
				else this.nextStep();
			};
			this.#wordT = setTimeout(go, 700);
			return;
		}
		setTimeout(() => this.#showOverlay({ kind: 'win', word, pts, meaning }), 550);
	}

	#lessonEnd() {
		const ratio = (c: number, w: number) => (c + w ? c / (c + w) : 1);
		const tested = this.#tc + this.#tw > 0;
		// The test decides the lesson; free play (no test) falls back to practice accuracy.
		const acc = tested ? ratio(this.#tc, this.#tw) : ratio(this.#lc, this.#lw);
		const practicePct = tested ? Math.round(ratio(this.#lc, this.#lw) * 100) : null;
		const pass = acc >= PASS || isFree(this.lesson);
		if (pass) {
			this.lesson++;
			this.best = Math.max(this.best, this.lesson);
			this.#save();
		}
		this.#skipIntro = !pass;
		this.#showOverlay({
			kind: 'lessonEnd',
			pass,
			pct: Math.round(acc * 100),
			practicePct,
			lesson: this.lesson
		});
	}

	// ---------- daily warm-up ----------

	/** A short helper-free test of the letters from earlier lessons. */
	#startWarmup() {
		this.#warmup = true;
		this.#items = [];
		this.known = warmupLetters(this.lesson);
		this.fresh = [];
		this.#used = new Set();
		const heard = Math.ceil(WARMUP / 2);
		this.#steps = Array.from({ length: WARMUP }, (_, i): Step => ({
			type: i < heard ? 'listenTest' : 'test'
		}));
		this.#stepI = 0;
		this.#resetCounts();
		// The warm-up has its own intro, so skip the lesson's "Test time" card.
		this.#testAnnounced = true;
		this.step = null;
		this.seq = '';
		this.ghost = '';
		this.roundLabel = 'Warm-up';
		this.levelLabel = 'Letters you know · no helpers';
		this.#showOverlay({
			kind: 'warmupIntro',
			heard: heard,
			sent: WARMUP - heard,
			letters: [...this.known]
		});
	}

	#warmupEnd() {
		const pct = Math.round((this.#tc + this.#tw ? this.#tc / (this.#tc + this.#tw) : 1) * 100);
		this.#warmup = false;
		this.#save();
		this.#showOverlay({ kind: 'warmupEnd', pct, lesson: this.lesson });
	}

	// ---------- guide and drills ----------

	get #sheetOpen() {
		return this.guideOpen || this.practiceOpen || this.lessonsOpen;
	}

	/** Pauses keying and sound while a sheet covers the game. */
	#pauseForSheet() {
		this.#wasBusy = this.busy;
		this.busy = true;
		clearTimeout(this.#gapT);
		this.seq = '';
		this.ghost = '';
		this.#stopPlay();
	}

	openGuide() {
		if (this.#sheetOpen) return;
		this.#pauseForSheet();
		this.guideOpen = true;
	}

	closeGuide() {
		if (!this.guideOpen) return;
		this.guideOpen = false;
		this.busy = this.#wasBusy;
	}

	startDrill(kind: string, list: Signal[]) {
		this.closeGuide();
		this.#warmup = false;
		this.#stopPractice();
		this.#drill = { kind, list };
		this.#items = [];
		this.known = ORDER.slice();
		this.fresh = [];
		this.#steps = [...list]
			.sort(() => Math.random() - 0.5)
			.slice(0, 6)
			.map((item): Step => ({ type: 'sig', item }));
		this.#stepI = 0;
		this.roundLabel = kind;
		this.nextStep();
	}

	/** Letters shown in the "known" strip; hidden during drills and signal lessons. */
	get showKnown() {
		return this.#drill === null && !this.#items.length;
	}

	#drillEnd() {
		this.#showOverlay({ kind: 'drillEnd', drillKind: this.#drill!.kind });
	}

	drillAgain() {
		const d = this.#drill!;
		this.startDrill(d.kind, d.list);
	}

	// ---------- timed practice ----------

	/** Speed factor: 1 normally, lower in slowed-down practice. */
	get #speed() {
		return (this.#practice?.speed ?? 100) / 100;
	}

	get practicing() {
		return this.#practice !== null;
	}

	/** The last practice choices, or the letters learned so far for two minutes. */
	practicePrefs(): PracticePrefs {
		try {
			const p = JSON.parse(localStorage.getItem(PRACTICE_KEY) ?? 'null');
			if (p?.letters?.length && PRACTICE_MINUTES.includes(p.minutes))
				return { ...PRACTICE_DEFAULTS, ...p };
		} catch {
			/* storage unavailable */
		}
		return { ...PRACTICE_DEFAULTS, letters: charsUnlocked(this.best) };
	}

	openPractice() {
		if (this.#sheetOpen) return;
		this.#restoreIfWelcome();
		this.#pauseForSheet();
		this.practiceOpen = true;
	}

	closePractice() {
		if (!this.practiceOpen) return;
		this.practiceOpen = false;
		this.busy = this.#wasBusy;
	}

	/** A blind, timed round on chosen letters: hear a word, send a word, until time is up. */
	startPractice(prefs: PracticePrefs) {
		this.closePractice();
		const letters = ALL_CHARS.filter((l) => prefs.letters.includes(l));
		if (!letters.length) return;
		prefs = { ...prefs, letters, speed: Math.min(100, Math.max(50, prefs.speed)) };
		try {
			localStorage.setItem(PRACTICE_KEY, JSON.stringify(prefs));
		} catch {
			/* storage unavailable */
		}
		this.#stopPractice();
		this.#drill = null;
		this.#warmup = false;
		this.#lastPractice = prefs;
		this.#practice = { ...prefs, words: 0 };
		this.known = letters;
		this.fresh = [];
		this.#items = [];
		this.#used = new Set();
		this.#steps = [];
		this.#stepI = 0;
		this.#resetCounts();
		this.#testAnnounced = true;
		this.roundLabel = 'Practice';
		this.timeLeft = prefs.minutes * 60;
		// The clock stops while a sheet is open.
		this.#tick = setInterval(() => {
			if (this.#sheetOpen) return;
			if (--this.timeLeft <= 0) this.endPractice();
		}, 1000);
		this.nextStep();
	}

	endPractice() {
		const p = this.#practice;
		if (!p) return;
		this.closePractice();
		this.#stopPractice();
		clearTimeout(this.#wordT);
		const pct = (c: number, w: number) => (c + w ? Math.round((c / (c + w)) * 100) : null);
		this.#showOverlay({
			kind: 'practiceEnd',
			words: p.words,
			heardPct: pct(this.#hc, this.#hw),
			sentPct: pct(this.#tc - this.#hc, this.#tw - this.#hw)
		});
	}

	practiceAgain() {
		if (this.#lastPractice) this.startPractice(this.#lastPractice);
	}

	#stopPractice() {
		clearInterval(this.#tick);
		this.#practice = null;
		this.timeLeft = 0;
	}

	// ---------- lesson list ----------

	openLessons() {
		if (this.#sheetOpen) return;
		this.#restoreIfWelcome();
		this.#pauseForSheet();
		this.lessonsOpen = true;
	}

	closeLessons() {
		if (!this.lessonsOpen) return;
		this.lessonsOpen = false;
		this.busy = this.#wasBusy;
	}

	/** Jumps to any lesson already unlocked. Later lessons stay locked. */
	goToLesson(n: number) {
		if (n < 1 || n > this.best) return;
		this.lessonsOpen = false;
		this.#drill = null;
		this.#skipIntro = false;
		this.step = null;
		this.lesson = n;
		this.#save();
		this.showLessonIntro();
	}

	backToLessons() {
		this.#drill = null;
		this.#skipIntro = false;
		this.step = null;
		this.showLessonIntro();
	}
}

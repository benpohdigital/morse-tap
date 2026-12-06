import {
	DASH_MS,
	DECODE,
	GAP_MS,
	LEVELS,
	NLESSONS,
	ORDER,
	PASS,
	PRACTICE,
	TEST,
	isPrefix,
	lessonLetters,
	lessonName,
	levelFor,
	makeWord,
	testLevelFor
} from './morse';
import type { Signal } from './signals';
import { Tone } from './tone';

const STORAGE_KEY = 'morse-tap-v2';

export type Step =
	| { type: 'intro'; letter: string }
	| { type: 'prac' }
	| { type: 'test' }
	| { type: 'sig'; label: string; code?: string; meaning: string };

export type Overlay =
	| { kind: 'welcome'; savedLesson: number | null }
	| { kind: 'lessonIntro'; title: string; fresh: string[]; repeat: boolean }
	| { kind: 'win'; word: string; pts: number; meaning?: string }
	| { kind: 'testIntro'; count: number }
	| { kind: 'lessonEnd'; pass: boolean; pct: number; practicePct: number | null; lesson: number }
	| { kind: 'drillEnd'; drillKind: string };

interface Drill {
	kind: string;
	list: Signal[];
}

interface Saved {
	lesson: number;
	score: number;
}

export class Game {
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
	muted = $state(false);

	/** The code typed so far, plus the dot or dash being held. */
	live = $derived(this.seq + this.ghost);

	/** What the big letter next to the live code shows. */
	liveText = $derived.by(() => {
		const s = this.live;
		if (!s) return '';
		const code = this.step?.type === 'sig' ? this.step.code : undefined;
		if (code && this.step?.type === 'sig')
			return s === code ? this.step.label : code.startsWith(s) ? '…' : '?';
		return DECODE[s] ?? (isPrefix(s) ? '…' : '?');
	});

	/** True while keying the end-of-lesson test: no helpers, no hints. */
	testing = $derived(this.step?.type === 'test');

	hintLabel = $derived(
		this.testing ? 'No hints' : this.lvl >= 1 && this.step?.type === 'prac' ? 'Hint −5' : 'Hint'
	);

	/** A prosign or other single run that is keyed as one unit. */
	proCode = $derived(this.step?.type === 'sig' ? this.step.code : undefined);

	#steps: Step[] = [];
	#stepI = 0;
	#lc = 0;
	#lw = 0;
	#tc = 0;
	#tw = 0;
	#testAnnounced = false;
	#skipIntro = false;
	#used = new Set<string>();
	#drill = $state<Drill | null>(null);
	#wasBusy = false;
	#t0 = 0;
	#tone = new Tone();
	#holdT?: ReturnType<typeof setTimeout>;
	#gapT?: ReturnType<typeof setTimeout>;
	#hintT?: ReturnType<typeof setTimeout>;
	#wordT?: ReturnType<typeof setTimeout>;
	#flashT?: ReturnType<typeof setTimeout>;

	constructor() {
		const L = lessonLetters(1);
		this.known = L.known;
		this.fresh = L.fresh;
		this.overlay = { kind: 'welcome', savedLesson: null };
	}

	/** Call once in the browser: reads saved progress. */
	init() {
		const s = this.#load();
		this.overlay = { kind: 'welcome', savedLesson: s && s.lesson > 1 ? s.lesson : null };
	}

	// ---------- persistence ----------

	#save() {
		try {
			localStorage.setItem(STORAGE_KEY, JSON.stringify({ lesson: this.lesson, score: this.score }));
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

	continueSaved() {
		const s = this.#load();
		this.lesson = s?.lesson ?? 1;
		this.score = s?.score ?? 0;
		this.showLessonIntro();
	}

	startOver() {
		this.lesson = 1;
		this.score = 0;
		this.#save();
		this.showLessonIntro();
	}

	// ---------- key input ----------

	down() {
		if (this.busy || this.pressing) return;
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
		const max = this.proCode ? this.proCode.length : 4;
		if (this.seq.length >= max) this.#commit();
		else this.#gapT = setTimeout(() => this.#commit(), GAP_MS);
	}

	toggleMute() {
		this.muted = !this.muted;
		this.#tone.muted = this.muted;
	}

	hint() {
		if (this.busy || this.testing) return;
		if (this.lvl >= 1 && this.step?.type === 'prac') this.#hints++;
		this.hinting = true;
		clearTimeout(this.#hintT);
		this.#hintT = setTimeout(() => (this.hinting = false), 3000);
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
		const step = this.step;
		const practice = step?.type === 'prac';
		const test = step?.type === 'test';

		if (step?.type === 'sig' && step.code) {
			if (s === step.code) {
				this.idx = 1;
				this.#showFlash(true, step.label);
				this.#win();
			} else {
				this.#showFlash(false, null);
				this.#shake();
			}
			return;
		}

		const L = DECODE[s];
		if (L && L === this.word.charAt(this.idx)) {
			this.idx++;
			if (practice) this.#lc++;
			if (test) this.#tc++;
			this.#showFlash(true, L);
			if (this.idx === this.word.length) this.#win();
		} else {
			if (practice) this.#lw++;
			if (test) this.#tw++;
			this.#showFlash(false, L ?? null);
			this.#shake();
		}
	}

	// ---------- overlay ----------

	#showOverlay(o: Overlay) {
		this.busy = true;
		clearTimeout(this.#gapT);
		this.overlay = o;
	}

	// ---------- lessons ----------

	#buildSteps() {
		const L = lessonLetters(this.lesson);
		this.known = L.known;
		this.fresh = L.fresh;
		this.#used = new Set();
		const steps: Step[] = [];
		if (!this.#skipIntro) for (const letter of L.fresh) steps.push({ type: 'intro', letter });
		const n = this.lesson <= NLESSONS ? PRACTICE : 5;
		for (let i = 0; i < n; i++) steps.push({ type: 'prac' });
		// Free play is already helper-free, so only real lessons end with a test.
		if (this.lesson <= NLESSONS) for (let i = 0; i < TEST; i++) steps.push({ type: 'test' });
		this.#steps = steps;
		this.#stepI = 0;
		this.#lc = 0;
		this.#lw = 0;
		this.#tc = 0;
		this.#tw = 0;
		this.#testAnnounced = false;
	}

	showLessonIntro() {
		this.#buildSteps();
		this.seq = '';
		this.ghost = '';
		this.roundLabel = lessonName(this.lesson);
		this.levelLabel = this.fresh.length ? 'New letters' : 'All letters learned';
		this.#showOverlay({
			kind: 'lessonIntro',
			title: lessonName(this.lesson),
			fresh: [...this.fresh],
			repeat: this.#skipIntro
		});
	}

	nextStep() {
		if (this.#stepI >= this.#steps.length) {
			if (this.#drill) this.#drillEnd();
			else this.#lessonEnd();
			return;
		}
		if (this.#steps[this.#stepI].type === 'test' && !this.#testAnnounced) {
			this.#testAnnounced = true;
			this.step = null;
			this.levelLabel = 'Test · no helpers';
			this.#showOverlay({
				kind: 'testIntro',
				count: this.#steps.filter((s) => s.type === 'test').length
			});
			return;
		}
		const step = this.#steps[this.#stepI++];
		this.step = step;
		let meaning = '';
		if (step.type === 'intro') {
			this.word = step.letter.repeat(3);
			this.lvl = 0;
		} else if (step.type === 'sig') {
			this.word = step.label;
			this.lvl = 0;
			meaning = step.meaning;
		} else {
			this.word = makeWord(this.lesson, this.known, this.fresh, this.#used);
			this.#used.add(this.word);
			const n = Math.min(this.lesson, 13);
			this.lvl = step.type === 'test' ? testLevelFor(n) : levelFor(n);
		}
		this.idx = 0;
		this.seq = '';
		this.ghost = '';
		this.flash = null;
		this.#hints = 0;
		this.busy = false;
		clearTimeout(this.#wordT);
		clearTimeout(this.#hintT);

		const count = (t: Step['type']) => this.#steps.filter((s) => s.type === t).length;
		const done = (t: Step['type']) =>
			this.#steps.slice(0, this.#stepI).filter((s) => s.type === t).length;
		if (step.type === 'intro') this.levelLabel = `Learn ${step.letter} · all helpers on`;
		else if (step.type === 'sig')
			this.levelLabel = `${this.#drill!.kind} · ${this.#stepI} of ${this.#steps.length}`;
		else if (step.type === 'test')
			this.levelLabel = `Test ${done('test')} of ${count('test')} · no helpers`;
		else this.levelLabel = `Practice ${done('prac')} of ${count('prac')} · ${LEVELS[this.lvl]}`;
		this.meaning = meaning;

		this.hinting = false;
		this.wordHidden = false;
		this.stepCount++;
		this.overlay = null;
		if (this.lvl >= 4) this.#wordT = setTimeout(() => (this.wordHidden = true), 4000);
	}

	#win() {
		this.busy = true;
		clearTimeout(this.#gapT);
		clearTimeout(this.#wordT);
		this.hinting = false;
		const step = this.step!;
		const penalty = step.type === 'prac' && this.lvl >= 1 ? this.#hints * 5 : 0;
		const pts = Math.max(5, this.word.length * 10 - penalty);
		this.score += pts;
		const word = this.word;
		const meaning = step.type === 'sig' ? step.meaning : undefined;
		setTimeout(() => this.#showOverlay({ kind: 'win', word, pts, meaning }), 550);
	}

	#lessonEnd() {
		const ratio = (c: number, w: number) => (c + w ? c / (c + w) : 1);
		const tested = this.#tc + this.#tw > 0;
		// The test decides the lesson; free play (no test) falls back to practice accuracy.
		const acc = tested ? ratio(this.#tc, this.#tw) : ratio(this.#lc, this.#lw);
		const practicePct = tested ? Math.round(ratio(this.#lc, this.#lw) * 100) : null;
		const pass = acc >= PASS || this.lesson > NLESSONS;
		if (pass) {
			this.lesson++;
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

	// ---------- guide and drills ----------

	openGuide() {
		if (this.guideOpen) return;
		this.#wasBusy = this.busy;
		this.busy = true;
		clearTimeout(this.#gapT);
		this.seq = '';
		this.ghost = '';
		this.guideOpen = true;
	}

	closeGuide() {
		if (!this.guideOpen) return;
		this.guideOpen = false;
		this.busy = this.#wasBusy;
	}

	startDrill(kind: string, list: Signal[]) {
		this.closeGuide();
		this.#drill = { kind, list };
		this.known = ORDER.slice();
		this.fresh = [];
		this.#steps = [...list]
			.sort(() => Math.random() - 0.5)
			.slice(0, 6)
			.map((i) => ({ type: 'sig', label: i.label, code: i.code, meaning: i.meaning }));
		this.#stepI = 0;
		this.roundLabel = kind;
		this.nextStep();
	}

	/** Letters shown in the "known" strip; hidden during drills. */
	get showKnown() {
		return this.#drill === null;
	}

	#drillEnd() {
		this.#showOverlay({ kind: 'drillEnd', drillKind: this.#drill!.kind });
	}

	drillAgain() {
		const d = this.#drill!;
		this.startDrill(d.kind, d.list);
	}

	backToLessons() {
		this.#drill = null;
		this.#skipIntro = false;
		this.step = null;
		this.showLessonIntro();
	}
}

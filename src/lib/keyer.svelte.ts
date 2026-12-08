import { DASH_MS, GAP_MS } from './morse';
import { decodeRun } from './qso';
import { Tone } from './tone';

/** A pause this long after a letter ends the word. */
export const WORD_MS = GAP_MS * 2.2;

/**
 * A straight key for free text. Tap for a dot, hold for a dash. A short pause ends a
 * character, a longer one ends the word. Prosigns (KN, SK…) are keyed as one run, and
 * eight or more dots (ERR) rubs out the last word, as on the air.
 */
export class Keyer {
	/** Everything sent so far, words separated by single spaces. */
	text = $state('');
	/** Dots and dashes of the character being keyed. */
	seq = $state('');
	pressing = $state(false);
	dashing = $state(false);
	/** The last character keyed, or ✕ if the run meant nothing. */
	last = $state<{ text: string; ok: boolean } | null>(null);

	/** Called each time a word is finished (after the word-gap pause). */
	onword?: (words: string[]) => void;

	#tone: Tone;
	#t0 = 0;
	#holdT?: ReturnType<typeof setTimeout>;
	#gapT?: ReturnType<typeof setTimeout>;
	#wordT?: ReturnType<typeof setTimeout>;

	constructor(tone: Tone) {
		this.#tone = tone;
	}

	get words(): string[] {
		return this.text.trim().split(/\s+/).filter(Boolean);
	}

	down() {
		if (this.pressing) return;
		this.pressing = true;
		this.dashing = false;
		this.#t0 = performance.now();
		clearTimeout(this.#gapT);
		clearTimeout(this.#wordT);
		this.#tone.start();
		this.#holdT = setTimeout(() => (this.dashing = true), DASH_MS);
	}

	up() {
		if (!this.pressing) return;
		this.pressing = false;
		this.dashing = false;
		clearTimeout(this.#holdT);
		this.#tone.stop();
		this.seq += performance.now() - this.#t0 >= DASH_MS ? '-' : '.';
		this.#gapT = setTimeout(() => this.#endChar(), GAP_MS);
	}

	#endChar() {
		const run = this.seq;
		this.seq = '';
		if (!run) return;
		const got = decodeRun(run);
		if (got === 'ERR') {
			this.text = this.words.slice(0, -1).join(' ');
			if (this.text) this.text += ' ';
			this.last = { text: 'ERR', ok: true };
			return;
		}
		if (!got) {
			this.last = { text: '✕', ok: false };
			return;
		}
		// A prosign stands as its own word.
		const pro = got.length > 1;
		if (pro && this.text && !this.text.endsWith(' ')) this.text += ' ';
		this.text += got;
		this.last = { text: got, ok: true };
		if (pro) this.#endWord();
		else this.#wordT = setTimeout(() => this.#endWord(), WORD_MS - GAP_MS);
	}

	#endWord() {
		if (this.text && !this.text.endsWith(' ')) this.text += ' ';
		this.onword?.(this.words);
	}

	/** Rubs out the last character. */
	backspace() {
		clearTimeout(this.#wordT);
		this.text = this.text.trimEnd().slice(0, -1);
		this.seq = '';
	}

	reset() {
		this.stop();
		this.text = '';
		this.last = null;
	}

	stop() {
		clearTimeout(this.#holdT);
		clearTimeout(this.#gapT);
		clearTimeout(this.#wordT);
		if (this.pressing) this.#tone.stop();
		this.pressing = false;
		this.dashing = false;
		this.seq = '';
	}
}

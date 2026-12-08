/** The whole course: 13 letter lessons, then numbers, punctuation and radio procedure. */
import {
	DIGITS,
	NLESSONS,
	ORDER,
	PUNCT,
	WORDS,
	lessonLetters,
	levelFor,
	makeGroup,
	makeWord
} from './morse';
import { QCODES, prosign, word, type Signal } from './signals';

interface Base {
	name: string;
	section: string;
	/** Helper level for practice; tests are always helper-free. */
	level: number;
}

export type Lesson =
	| (Base & {
			kind: 'chars';
			/** New characters, each with its own intro. */
			fresh: string[];
			/** Characters the words are made from. */
			known: string[];
			make: (used: Set<string>) => string;
	  })
	| (Base & {
			kind: 'signals';
			blurb: string;
			/** Prosigns (with a code) are keyed as one run; the rest letter by letter. */
			items: Signal[];
	  })
	| (Base & { kind: 'free'; known: string[] });

const rnd = (n: number) => Math.floor(Math.random() * n);
const shuffle = <T>(a: T[]) => [...a].sort(() => Math.random() - 0.5);

const letterLessons: Lesson[] = Array.from({ length: NLESSONS }, (_, i) => {
	const n = i + 1;
	const { known, fresh } = lessonLetters(n);
	return {
		kind: 'chars',
		name: `Lesson ${n}`,
		section: 'Letters',
		level: levelFor(n),
		fresh,
		known,
		make: (used) => makeWord(n, known, fresh, used)
	};
});

/** Groups of 3 to 5 digits with one or two of the new ones in, like real number traffic. */
function numbers(fresh: string[], known: string[], level: number, name: string): Lesson {
	return {
		kind: 'chars',
		name,
		section: 'Numbers and punctuation',
		level,
		fresh,
		known,
		make: () => makeGroup(4, known, shuffle(fresh).slice(0, 1 + rnd(2)))
	};
}

const SHORT_WORDS = WORDS.filter((w) => w.length <= 4);

const extraLessons: Lesson[] = [
	numbers(DIGITS.slice(0, 5), DIGITS.slice(0, 5), 0, 'Numbers 1–5'),
	numbers(DIGITS.slice(5), DIGITS, 1, 'Numbers 6–0'),
	{
		kind: 'chars',
		name: 'Punctuation',
		section: 'Numbers and punctuation',
		level: 0,
		fresh: PUNCT,
		known: [...ORDER, ...PUNCT],
		make: () => SHORT_WORDS[rnd(SHORT_WORDS.length)] + PUNCT[rnd(PUNCT.length)]
	},
	{
		kind: 'signals',
		name: 'Ending a turn',
		section: 'Radio procedure',
		level: 0,
		blurb: 'Prosigns are sent as one run with no gap inside: AR is five symbols, not A then R.',
		items: ['K', 'KN', 'AR', 'SK', 'BT', 'R'].map(prosign)
	},
	{
		kind: 'signals',
		name: 'Mistakes and SOS',
		section: 'Radio procedure',
		level: 0,
		blurb: "Made a mistake? Send ERR and the word again. Didn't catch it? Ask.",
		items: [prosign('ERR'), prosign('IMI'), word('AGN'), word('PSE'), prosign('AS'), prosign('SOS')]
	},
	{
		kind: 'signals',
		name: 'Radio shorthand',
		section: 'Radio procedure',
		level: 1,
		blurb: 'Short words save time. These turn up in almost every contact.',
		items: ['CQ', 'DE', 'TNX', 'ES', 'FB', 'OM', 'UR', 'HI'].map(word)
	},
	{
		kind: 'signals',
		name: 'Reports and sign-offs',
		section: 'Radio procedure',
		level: 1,
		blurb: 'Signal reports, chat and goodbyes. 73 ends almost every contact.',
		items: ['RST', '599', 'WX', 'ANT', 'RIG', 'CUL', '73', '88'].map(word)
	},
	{
		kind: 'signals',
		name: 'Q-codes',
		section: 'Radio procedure',
		level: 1,
		blurb: 'Three-letter codes that mean a whole sentence. Add ? to make one a question.',
		items: QCODES
	}
];

export const COURSE: Lesson[] = [
	...letterLessons,
	...extraLessons,
	{ kind: 'free', name: 'Free play', section: 'Free play', level: 4, known: ORDER }
];

/** Lessons with a test; free play is the last entry. */
export const NCOURSE = COURSE.length - 1;

/** Lesson n, counting from 1. Past the end is free play. */
export function lessonAt(n: number): Lesson {
	return COURSE[Math.min(Math.max(n, 1), COURSE.length) - 1];
}

export function lessonName(n: number): string {
	return lessonAt(n).name;
}

export function isFree(n: number): boolean {
	return lessonAt(n).kind === 'free';
}

/** Every character unlocked by the start of lesson n, in teaching order. */
export function charsUnlocked(n: number): string[] {
	const seen = new Set<string>();
	for (let i = 1; i <= Math.min(n, COURSE.length); i++) {
		const l = lessonAt(i);
		if (l.kind !== 'signals') for (const c of l.known) seen.add(c);
	}
	return [...seen];
}

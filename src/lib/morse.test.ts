import { describe, expect, it } from 'vitest';
import {
	CODES,
	DECODE,
	MORSE,
	NLESSONS,
	ORDER,
	TREE_NODES,
	WORDS,
	isPrefix,
	lessonLetters,
	levelFor,
	makeGroup,
	makeWord,
	testLevelFor,
	dayKey,
	farnsworth,
	listenWpm,
	schedule,
	needsWarmup,
	warmupLetters
} from './morse';

describe('morse tables', () => {
	it('decodes every letter back to itself', () => {
		for (const [letter, code] of Object.entries(MORSE)) expect(DECODE[code]).toBe(letter);
		expect(CODES).toHaveLength(26 + 10 + 4);
		expect(new Set(CODES).size).toBe(CODES.length);
	});

	it('teaches all 26 letters in 13 lessons', () => {
		expect(new Set(ORDER).size).toBe(26);
		expect(NLESSONS).toBe(13);
	});

	it('keeps words unique and 3 to 6 letters', () => {
		expect(new Set(WORDS).size).toBe(WORDS.length);
		for (const w of WORDS) expect(w.length).toBeGreaterThanOrEqual(3);
		for (const w of WORDS) expect(w.length).toBeLessThanOrEqual(6);
	});

	it('builds a tree node for every code prefix', () => {
		expect(TREE_NODES[0]).toBe('');
		for (const l of ORDER) expect(TREE_NODES).toContain(MORSE[l]);
		expect(TREE_NODES).not.toContain(MORSE['5']);
		expect(isPrefix('.-')).toBe(true);
		expect(isPrefix('-------')).toBe(false);
	});
});

describe('lessons', () => {
	it('adds two fresh letters per lesson', () => {
		expect(lessonLetters(1)).toEqual({ known: ['E', 'T'], fresh: ['E', 'T'] });
		expect(lessonLetters(2)).toEqual({ known: ['E', 'T', 'A', 'I'], fresh: ['A', 'I'] });
		expect(lessonLetters(14)).toEqual({ known: ORDER, fresh: [] });
	});

	it('steps the helper level up with the lesson', () => {
		expect([1, 3, 4, 6, 7, 9, 10, 11, 12, 13].map(levelFor)).toEqual([
			0, 0, 1, 1, 2, 2, 3, 3, 4, 4
		]);
	});

	it('tests every lesson with no helpers', () => {
		for (let n = 1; n <= NLESSONS; n++) {
			expect(testLevelFor(n)).toBeGreaterThanOrEqual(3);
			expect(testLevelFor(n)).toBeGreaterThanOrEqual(levelFor(n));
		}
	});

	it('puts every fresh letter in a group', () => {
		for (let i = 0; i < 50; i++) {
			const g = makeGroup(2, ['E', 'T', 'A', 'I'], ['A', 'I']);
			expect(g).toContain('A');
			expect(g).toContain('I');
		}
	});

	it('only uses known letters and includes a fresh one', () => {
		for (let n = 1; n <= NLESSONS; n++) {
			const { known, fresh } = lessonLetters(n);
			for (let i = 0; i < 30; i++) {
				const w = makeWord(n, known, fresh, new Set());
				for (const c of w) expect(known).toContain(c);
				expect([...w].some((c) => fresh.includes(c))).toBe(true);
			}
		}
	});

	it('uses words of 4+ letters in free play', () => {
		const { known, fresh } = lessonLetters(14);
		for (let i = 0; i < 30; i++)
			expect(makeWord(14, known, fresh, new Set()).length).toBeGreaterThanOrEqual(4);
	});
});

describe('daily warm-up', () => {
	it('revises only letters from earlier lessons', () => {
		expect(warmupLetters(1)).toEqual([]);
		expect(warmupLetters(2)).toEqual(['E', 'T']);
		expect(warmupLetters(3)).toEqual(['E', 'T', 'A', 'I']);
		expect(warmupLetters(14)).toEqual(ORDER);
		expect(warmupLetters(20)).toEqual(ORDER);
	});

	it('asks once per day, after the first lesson', () => {
		expect(needsWarmup(null, '2026-12-08')).toBe(false);
		expect(needsWarmup({ lesson: 1 }, '2026-12-08')).toBe(false);
		expect(needsWarmup({ lesson: 3 }, '2026-12-08')).toBe(true);
		expect(needsWarmup({ lesson: 3, day: '2026-12-07' }, '2026-12-08')).toBe(true);
		expect(needsWarmup({ lesson: 3, day: '2026-12-08' }, '2026-12-08')).toBe(false);
	});

	it('keys days by local date', () => {
		expect(dayKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
	});
});

describe('listening timing', () => {
	it('plays plain timing at or above the letter speed', () => {
		expect(farnsworth(20, 20)).toEqual({ unit: 60, letterGap: 180, wordGap: 420 });
	});

	it('stretches only the gaps for a slower overall speed', () => {
		const t = farnsworth(20, 8);
		expect(t.unit).toBe(60);
		expect(t.letterGap).toBeGreaterThan(180);
		expect(t.wordGap / t.letterGap).toBeCloseTo(7 / 3);
	});

	it('gets faster with the lessons', () => {
		expect(listenWpm(1)).toBe(5);
		for (let n = 2; n <= 20; n++) expect(listenWpm(n)).toBeGreaterThanOrEqual(listenWpm(n - 1));
		expect(listenWpm(20)).toBeLessThan(18);
	});

	it('schedules dots, dashes and gaps', () => {
		const t = { unit: 10, letterGap: 50, wordGap: 100 };
		const { beeps, ends, total } = schedule(['.-', '.'], t);
		expect(beeps).toEqual([
			{ at: 0, len: 10, letter: 0, el: 0 },
			{ at: 20, len: 30, letter: 0, el: 1 },
			{ at: 100, len: 10, letter: 1, el: 0 }
		]);
		expect(ends).toEqual([50, 110]);
		expect(total).toBe(110);
	});

	it('leaves a word gap, not a letter gap, between words', () => {
		const t = { unit: 10, letterGap: 50, wordGap: 100 };
		const { beeps, total } = schedule(['.', ' ', '.'], t);
		expect(beeps.map((b) => b.at)).toEqual([0, 110]);
		expect(total).toBe(120);
	});
});

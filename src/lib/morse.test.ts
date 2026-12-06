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
	testLevelFor
} from './morse';

describe('morse tables', () => {
	it('decodes every letter back to itself', () => {
		for (const [letter, code] of Object.entries(MORSE)) expect(DECODE[code]).toBe(letter);
		expect(CODES).toHaveLength(26);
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
		for (const c of CODES) expect(TREE_NODES).toContain(c);
		expect(isPrefix('.-')).toBe(true);
		expect(isPrefix('-----')).toBe(false);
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

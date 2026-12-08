import { describe, expect, it } from 'vitest';
import { COURSE, NCOURSE, charsUnlocked, isFree, lessonAt, lessonName } from './course';
import { ALL_CHARS, DIGITS, MORSE, NLESSONS, ORDER, PUNCT } from './morse';

describe('course', () => {
	it('teaches letters first, then extras, then free play', () => {
		expect(lessonName(1)).toBe('Lesson 1');
		expect(lessonName(NLESSONS)).toBe(`Lesson ${NLESSONS}`);
		expect(lessonName(NLESSONS + 1)).toBe('Numbers 1–5');
		expect(isFree(NCOURSE + 1)).toBe(true);
		expect(isFree(NCOURSE)).toBe(false);
		expect(lessonAt(999).kind).toBe('free');
	});

	it('teaches every character once', () => {
		const taught = COURSE.flatMap((l) => (l.kind === 'chars' ? l.fresh : []));
		expect(taught).toEqual(ALL_CHARS);
	});

	it('makes practice words only from known characters, using a fresh one', () => {
		for (const l of COURSE) {
			if (l.kind !== 'chars') continue;
			for (let i = 0; i < 30; i++) {
				const w = l.make(new Set());
				for (const c of w) expect(l.known).toContain(c);
				expect([...w].some((c) => l.fresh.includes(c))).toBe(true);
			}
		}
	});

	it('defines every signal, all keyable', () => {
		for (const l of COURSE) {
			if (l.kind !== 'signals') continue;
			expect(l.items.length).toBeGreaterThan(3);
			for (const s of l.items) {
				expect(s?.meaning).toBeTruthy();
				if (s.code) expect(s.code).toMatch(/^[.-]+$/);
				else for (const c of s.label) expect(MORSE[c]).toBeDefined();
			}
		}
	});

	it('unlocks characters as lessons go by', () => {
		expect(charsUnlocked(1)).toEqual(['E', 'T']);
		expect(charsUnlocked(NLESSONS)).toEqual(ORDER);
		expect(charsUnlocked(NCOURSE + 1)).toEqual([...ORDER, ...DIGITS, ...PUNCT]);
	});
});

import { describe, expect, it } from 'vitest';
import { WORD_GAP } from './morse';
import {
	answerScript,
	codesForText,
	decodeRun,
	isCallsign,
	isReport,
	parseCopy,
	randomStation,
	sentReport
} from './qso';

const me = { call: 'G4ABC', name: 'BEN', qth: 'LEEDS' };
const them = { call: 'M0XYZ', name: 'SAM', qth: 'YORK', rst: '579' };

describe('stations', () => {
	it('makes valid, different callsigns and reports', () => {
		for (let i = 0; i < 200; i++) {
			const s = randomStation('G4ABC');
			expect(isCallsign(s.call)).toBe(true);
			expect(s.call).not.toBe('G4ABC');
			expect(isReport(s.rst)).toBe(true);
		}
	});

	it('checks callsigns and reports', () => {
		expect(isCallsign('G4ABC')).toBe(true);
		expect(isCallsign('2E0AB')).toBe(true);
		expect(isCallsign('GABC')).toBe(false);
		expect(isCallsign('1234')).toBe(false);
		expect(isReport('599')).toBe(true);
		expect(isReport('699')).toBe(false);
		expect(isReport('590')).toBe(false);
	});
});

describe('sending and decoding', () => {
	it('plays prosigns as one run and splits words', () => {
		expect(codesForText('DE KN')).toEqual(['-..', '.', WORD_GAP, '-.--.']);
		expect(codesForText('73')).toEqual(['--...', '...--']);
	});

	it('decodes characters, prosigns and ERR', () => {
		expect(decodeRun('.-')).toBe('A');
		expect(decodeRun('-.--.')).toBe('KN');
		expect(decodeRun('...-.-')).toBe('SK');
		expect(decodeRun('........')).toBe('ERR');
		expect(decodeRun('..........')).toBe('ERR');
		expect(decodeRun('.-.-.-.-')).toBeNull();
	});
});

describe('the script', () => {
	const turns = answerScript(me, them);

	it('alternates them and me, starting with their CQ', () => {
		expect(turns.map((t) => t.who)).toEqual(['them', 'me', 'them', 'me', 'them', 'me']);
		const first = turns[0];
		expect(first.who === 'them' && first.text).toBe('CQ CQ DE M0XYZ M0XYZ K');
	});

	it('passes every check with the suggested reply', () => {
		for (const t of turns) {
			if (t.who !== 'me') continue;
			const words = t.suggest.split(' ');
			for (const c of t.checks) expect(c.ok(words), c.label).toBe(true);
		}
	});

	it('fails checks that are missing or wrong', () => {
		const t = turns[3];
		if (t.who !== 'me') throw new Error('expected my turn');
		const words = 'M0XYZ DE G4ABC RST 699 NAME BOB KN'.split(' ');
		const failed = t.checks.filter((c) => !c.ok(words)).map((c) => c.label);
		expect(failed).toEqual(['THANKS', 'REPORT', 'NAME', 'QTH']);
	});
});

describe('reading a copy', () => {
	it('fills log fields from the copy', () => {
		expect(parseCopy('cq cq de m0xyz m0xyz k')).toEqual({ call: 'M0XYZ' });
		expect(parseCopy('G4ABC DE M0XYZ R TNX UR RST 579 579 NAME SAM SAM QTH YORK YORK KN')).toEqual({
			call: 'M0XYZ',
			rst: '579',
			name: 'SAM',
			qth: 'YORK'
		});
	});

	it('ignores half-copied fields', () => {
		expect(parseCopy('DE M0')).toEqual({});
		expect(parseCopy('NAME')).toEqual({});
	});

	it('reads the report you sent', () => {
		expect(sentReport('UR RST 589 589'.split(' '))).toBe('589');
		expect(sentReport('UR RST 5'.split(' '))).toBeUndefined();
	});
});

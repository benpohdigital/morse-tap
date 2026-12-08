/** QSO simulator: the other station, the script of a contact, and checking both sides. */
import { DECODE, MORSE, WORD_GAP } from './morse';
import { PROSIGNS } from './signals';

export interface Station {
	call: string;
	name: string;
	qth: string;
}

export interface Me extends Station {}

/** Their station, plus the signal report they give you. */
export interface Them extends Station {
	rst: string;
}

const rnd = (n: number) => Math.floor(Math.random() * n);
const pick = <T>(a: readonly T[]): T => a[rnd(a.length)];
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** Callsign prefixes with towns that fit them, so a German call comes from a German town. */
const AREAS: [prefixes: string[], towns: string[]][] = [
	[
		['G', 'M', '2E'],
		['YORK', 'BATH', 'HULL', 'DOVER', 'LEWES', 'ELY', 'DERBY', 'TRURO', 'RYE']
	],
	[
		['K', 'W', 'N'],
		['RENO', 'BOSTON', 'DENVER', 'AUSTIN', 'MIAMI', 'TULSA', 'OMAHA', 'SALEM']
	],
	[['DL'], ['BONN', 'KIEL', 'ULM', 'TRIER', 'JENA']],
	[['F'], ['PARIS', 'NICE', 'LYON', 'BREST']],
	[['EA'], ['MADRID', 'LEON', 'VIGO']],
	[['I'], ['ROMA', 'PISA', 'COMO']],
	[['PA'], ['DELFT', 'EDE', 'GOUDA']],
	[['OZ'], ['ODENSE', 'AARHUS']],
	[['SM'], ['LUND', 'UMEA']],
	[['VE'], ['OTTAWA', 'REGINA']],
	[['VK'], ['PERTH', 'HOBART']],
	[['JA'], ['TOKYO', 'NARA', 'KOBE']]
];

const NAMES = [
	'SAM',
	'JOE',
	'ANN',
	'BOB',
	'JIM',
	'TOM',
	'PAT',
	'KEN',
	'SUE',
	'LIZ',
	'DAN',
	'MIKE',
	'PETE',
	'JAN',
	'HANS',
	'LUC',
	'ANA',
	'ROY',
	'MAX',
	'EVA'
];

/** Mostly clean reports, with the odd weaker one. */
const REPORTS = ['599', '599', '589', '579', '579', '569', '559', '479'];

export function randomStation(not?: string): Them {
	for (;;) {
		const [prefixes, towns] = pick(AREAS);
		const suffix = Array.from({ length: 2 + rnd(2) }, () => pick([...LETTERS])).join('');
		const call = `${pick(prefixes)}${rnd(10)}${suffix}`;
		if (call !== not) return { call, name: pick(NAMES), qth: pick(towns), rst: pick(REPORTS) };
	}
}

/** A callsign: letters and digits, with at least one digit, like G4ABC or M0XYZ. */
export function isCallsign(s: string): boolean {
	return /^[A-Z0-9]{3,8}$/.test(s) && /\d/.test(s) && /[A-Z]/.test(s);
}

/** A signal report: readability 1–5, strength 1–9, tone 1–9. */
export function isReport(s: string): boolean {
	return /^[1-5][1-9][1-9]$/.test(s);
}

// ---------- what gets sent ----------

/** Prosigns that appear as whole words in a contact, keyed or played as one run. */
const PROSIGN_WORDS = new Map(
	PROSIGNS.filter((p) => ['AR', 'KN', 'SK', 'BT'].includes(p.label)).map((p) => [p.label, p.code])
);

/** Codes for a whole transmission: prosigns as one run, words split by word gaps. */
export function codesForText(text: string): string[] {
	const out: string[] = [];
	text
		.trim()
		.split(/\s+/)
		.forEach((word, i) => {
			if (i) out.push(WORD_GAP);
			const pro = PROSIGN_WORDS.get(word);
			if (pro) out.push(pro);
			else for (const ch of word) if (MORSE[ch]) out.push(MORSE[ch]);
		});
	return out;
}

/** What a keyed run means: a character, a prosign word, ERR, or null if it means nothing. */
export function decodeRun(code: string): string | null {
	if (/^\.{8,}$/.test(code)) return 'ERR';
	if (DECODE[code]) return DECODE[code];
	for (const [label, c] of PROSIGN_WORDS) if (c === code) return label;
	return null;
}

// ---------- the script ----------

export type LogField = 'call' | 'rst' | 'name' | 'qth';

export interface Check {
	label: string;
	/** What to send, shown as a prompt. */
	hint: string;
	ok: (words: string[]) => boolean;
}

export type Turn =
	| { who: 'them'; text: string; fields: LogField[] }
	| { who: 'me'; checks: Check[]; suggest: string; over: string[] };

/** True if `word` is followed straight after by a word that passes `next`. */
function followedBy(words: string[], word: string, next: (w: string) => boolean): boolean {
	return words.some((w, i) => w === word && i + 1 < words.length && next(words[i + 1]));
}

/** A complete contact where you answer their CQ. */
export function answerScript(me: Me, them: Them): Turn[] {
	const has = (w: string) => (words: string[]) => words.includes(w);
	const calls = (): Check[] => [
		{ label: 'THEIR CALL', hint: them.call, ok: has(them.call) },
		{ label: 'DE', hint: 'DE', ok: has('DE') },
		{ label: 'YOUR CALL', hint: me.call, ok: has(me.call) }
	];
	const over = (accept: string[], hint = accept[0]): Check => ({
		label: 'OVER',
		hint,
		ok: (w) => accept.includes(w.at(-1) ?? '')
	});
	return [
		{
			who: 'them',
			text: `CQ CQ DE ${them.call} ${them.call} K`,
			fields: ['call']
		},
		{
			who: 'me',
			checks: [...calls(), over(['K', 'KN'], 'K')],
			suggest: `${them.call} DE ${me.call} K`,
			over: ['K', 'KN']
		},
		{
			who: 'them',
			text:
				`${me.call} DE ${them.call} R TNX UR RST ${them.rst} ${them.rst} ` +
				`NAME ${them.name} ${them.name} QTH ${them.qth} ${them.qth} KN`,
			fields: ['rst', 'name', 'qth']
		},
		{
			who: 'me',
			checks: [
				...calls(),
				{ label: 'THANKS', hint: `TNX ${them.name}`, ok: has('TNX') },
				{
					label: 'REPORT',
					hint: 'RST 599',
					ok: (w) => followedBy(w, 'RST', isReport)
				},
				{
					label: 'NAME',
					hint: `NAME ${me.name}`,
					ok: (w) => followedBy(w, 'NAME', (x) => x === me.name)
				},
				{
					label: 'QTH',
					hint: `QTH ${me.qth}`,
					ok: (w) => followedBy(w, 'QTH', (x) => x === me.qth)
				},
				over(['KN', 'K'], 'KN')
			],
			suggest: `${them.call} DE ${me.call} R TNX ${them.name} UR RST 599 NAME ${me.name} QTH ${me.qth} KN`,
			over: ['KN', 'K']
		},
		{
			who: 'them',
			text: `${me.call} DE ${them.call} R TNX ${me.name} 73 CUL SK`,
			fields: []
		},
		{
			who: 'me',
			checks: [...calls(), { label: 'BEST WISHES', hint: '73', ok: has('73') }, over(['SK'], 'SK')],
			suggest: `${them.call} DE ${me.call} TNX 73 SK`,
			over: ['SK']
		}
	];
}

// ---------- reading your copy ----------

/** Fills log fields from what you copied: the word after DE, RST, NAME and QTH. */
export function parseCopy(copy: string): Partial<Record<LogField, string>> {
	const w = copy.toUpperCase().trim().split(/\s+/);
	const after = (key: string) => {
		const i = w.lastIndexOf(key);
		return i >= 0 && i + 1 < w.length ? w[i + 1] : undefined;
	};
	const out: Partial<Record<LogField, string>> = {};
	const de = after('DE');
	if (de && isCallsign(de)) out.call = de;
	const rst = after('RST') ?? after('UR');
	if (rst && /^\d{3}$/.test(rst)) out.rst = rst;
	const name = after('NAME');
	if (name) out.name = name;
	const qth = after('QTH');
	if (qth) out.qth = qth;
	return out;
}

/** The report you sent them, read from what you keyed. */
export function sentReport(words: string[]): string | undefined {
	const i = words.lastIndexOf('RST');
	return i >= 0 && isReport(words[i + 1] ?? '') ? words[i + 1] : undefined;
}

export interface LogEntry {
	utc: string;
	call: string;
	sent: string;
	rcvd: string;
	name: string;
	qth: string;
	/** Percentages for this contact. */
	copy: number;
	sending: number;
}

/** A time as a four-digit UTC log time, e.g. 1422. */
export function utcTime(d = new Date()): string {
	return `${String(d.getUTCHours()).padStart(2, '0')}${String(d.getUTCMinutes()).padStart(2, '0')}`;
}

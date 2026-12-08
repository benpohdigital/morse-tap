export interface Signal {
	label: string;
	code?: string;
	meaning: string;
}

/** Procedure signals, sent as one run with no letter gaps inside. */
export const PROSIGNS: Required<Signal>[] = [
	{ label: 'AR', code: '.-.-.', meaning: 'End of message.' },
	{ label: 'K', code: '-.-', meaning: 'Over. Any station, go ahead.' },
	{ label: 'KN', code: '-.--.', meaning: 'Over. Only the station I called, go ahead.' },
	{ label: 'SK', code: '...-.-', meaning: 'End of contact. I am finished.' },
	{ label: 'BT', code: '-...-', meaning: 'Break. A new thought or paragraph.' },
	{ label: 'AS', code: '.-...', meaning: 'Wait.' },
	{ label: 'R', code: '.-.', meaning: 'Received. I got it.' },
	{ label: 'IMI', code: '..--..', meaning: 'Question mark. Please repeat.' },
	{ label: 'AAA', code: '.-.-.-', meaning: 'Full stop (period).' },
	{ label: 'MIM', code: '--..--', meaning: 'Comma.' },
	{
		label: 'ERR',
		code: '........',
		meaning: 'Error. Ignore my last word. I will send it again.'
	},
	{
		label: 'SOS',
		code: '...---...',
		meaning: 'Distress call. Sent as one run, not as three letters.'
	}
];

export const QCODES: Signal[] = [
	['QTH', 'My location.'],
	['QSL', 'I got your message.'],
	['QRM', 'Other stations cause interference.'],
	['QRN', 'Static or natural noise.'],
	['QRS', 'Send slower.'],
	['QRQ', 'Send faster.'],
	['QRT', 'I am stopping now.'],
	['QSY', 'Change frequency.'],
	['QRZ', 'Who is calling me?']
].map(([label, meaning]) => ({ label, meaning }));

export const SHORT: Signal[] = [
	['CQ', 'Calling any station.'],
	['DE', 'From. This is…'],
	['PSE', 'Please.'],
	['TNX', 'Thanks.'],
	['AGN', 'Again.'],
	['ES', 'And.'],
	['FB', 'Fine business. Very good.'],
	['OM', 'Old man. A friendly word for a man.'],
	['UR', 'Your.'],
	['WX', 'Weather.'],
	['CUL', 'See you later.'],
	['RST', 'Signal report: readability, strength, tone.'],
	['ANT', 'Antenna.'],
	['RIG', 'Radio equipment.'],
	['HI', 'A laugh.']
].map(([label, meaning]) => ({ label, meaning }));

/** Numbers used as words on the radio. */
export const NUMBER_WORDS: Signal[] = [
	['73', 'Best regards.'],
	['88', 'Love and kisses.'],
	['599', 'Signal report: perfectly readable, strong, clean tone.']
].map(([label, meaning]) => ({ label, meaning }));

export const ABBREV: Signal[] = [...QCODES, ...SHORT];

/** Finds a short word, number word or Q-code by its label. */
export function word(label: string): Signal {
	return [...SHORT, ...QCODES, ...NUMBER_WORDS].find((s) => s.label === label)!;
}

export const KIND_SIG = 'Signals';
export const KIND_WORDS = 'Words and Q-codes';

export function prosign(label: string): Required<Signal> {
	return PROSIGNS.find((p) => p.label === label)!;
}

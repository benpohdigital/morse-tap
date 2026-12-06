/** Pure Morse data and lesson logic. No DOM, no state. */

export const MORSE: Record<string, string> = {
	A: '.-',
	B: '-...',
	C: '-.-.',
	D: '-..',
	E: '.',
	F: '..-.',
	G: '--.',
	H: '....',
	I: '..',
	J: '.---',
	K: '-.-',
	L: '.-..',
	M: '--',
	N: '-.',
	O: '---',
	P: '.--.',
	Q: '--.-',
	R: '.-.',
	S: '...',
	T: '-',
	U: '..-',
	V: '...-',
	W: '.--',
	X: '-..-',
	Y: '-.--',
	Z: '--..'
};

export const DECODE: Record<string, string> = Object.fromEntries(
	Object.entries(MORSE).map(([letter, code]) => [code, letter])
);

export const CODES = Object.values(MORSE);

/** Letters are taught in order of how common they are in English, two per lesson. */
export const ORDER = 'ETAINSOHRDLUCMWFGYPBVKJXQZ'.split('');
export const NLESSONS = ORDER.length / 2;

/** Timing and pass rules. */
export const DASH_MS = 220;
export const GAP_MS = 900;
export const PRACTICE = 4;
/** Words in the end-of-lesson test, keyed with no helpers. */
export const TEST = 3;
export const PASS = 0.8;

export const LEVELS = ['Guided', 'No code hints', 'Chart fading', 'Blind letters', 'Memory'];

const WORD_SOURCE =
	'TEE TEA EAT ATE ETA TIE TAT SIT SAT SEA SET TEN NET ANT TAN SIN TIN NIT SEE ANTE EAST SEAT TEAS EATS NEST NETS TENS SENT SNAIL SAINT STAIN TASTE STATE TEASE TENANT ' +
	'TOE TON NOT NOTE ONE OAT OAK SON SOT TOO SOON NOON TOAST STONE NOSE NOTES TOES HOT HAT HIT HIS HAS HEN SHE SHOT SHINE THIS THAT THEN THE HEAT HEAT HINT THIN SHEET NOISE ' +
	'RAT RAN ROT RIO ARE ART EAR ERA RIDE ROSE RATE RAIN RINSE STAR STAIR TRAIN SHORT SHARE HEART EARTH OTHER ROAD DOT DAD DEN DID DOE DIE RED RID TED SAD AND ADD DONE DOOR DARE DEAR TRADE STEAD ' +
	'LET LIT LOT LAD LID LIE LAND LATE LIST LINE LONE ISLE TILE TOLL STALE SOLID LEAD LOAD DOLL SLED ' +
	'USE OUR OUT URN RUN RUT SUN SUE NUT SOUR SOUND ROUND HOUSE MOUSE TRUST UNTIL STUN DUST DUSK LOUD AUNT ' +
	'CAT COT CUT CAN CAR CUP CRY COIN COAST CLOUD CHAIN CHAIR CHEST CLEAN CLEAR CRUST CARD CODE CASE ICE ACE ACT ' +
	'MAN MAP MAT MEN MET MUD MOP MAY MOON MEAN MEAT TEAM TIME MOST MIST MOTH MINT MORE MOUSE MAIN MOUNT STORM DREAM ' +
	'WET WIN WIT WAS WAR WAY WHO WHY NEW NOW OWN WIND WINE WEST WENT WIDE WORD WORLD WATER WORST TOWN DOWN SNOW SHOW ' +
	'FAN FAT FIT FED FIN FOR FUN FIRE FAST FELT FIND FOUR FRONT FIELD FIRST FRESH FLAT FAIR ' +
	'GET GOT GAS GUM GUN GUY GIN GOD GOAT GATE GIFT GOLD GLAD GRAIN GREEN GRASS GHOST GRAND ' +
	'YES YET YOU YEAR YARD YEAH TODAY STUDY STORY HAPPY DAILY ENJOY PARTY ' +
	'PAN PAT PEN PET PIG PIT POT PUT PAY PIE PUN PAIN PLAN PAINT POINT PLANT PRINT PIANO POUND PLATE PRIDE SPORT SPIN SPEND ' +
	'BAD BAG BAT BED BIG BIT BOX BOY BUS BUT BUY BEE BEST BOAT BAND BIRD BRAIN BREAD BEACH BLUE BLACK BRING ' +
	'VAN VET VOW VERY VOTE VINE LOVE GIVE HAVE SAVE DRIVE RIVER SEVEN NEVER EVEN OVER ' +
	'KEY KID KIT KIND KING KNOW KEEP KNIT SKIN SKY SKIP STICK THINK DRINK BLINK TRUCK ' +
	'JAM JAR JET JOB JOY JOG JUMP JOIN JUST JOKE JUNE JOLLY JUDGE ENJOY ' +
	'BOX FOX FIX MIX SIX AXE EXIT NEXT TEXT TAXI RELAX SIXTH EXTRA MIXED FIXED ' +
	'QUIZ QUIT QUIET QUICK QUEEN QUITE ZIP ZOO ZONE ZERO ZEST ZEBRA SIZE MAZE DOZEN LAZY CRAZY BUZZ FUZZY JAZZ';

export const WORDS = [...new Set(WORD_SOURCE.split(' '))].filter(
	(w) => w.length >= 3 && w.length <= 6
);

export function lessonLetters(n: number): { known: string[]; fresh: string[] } {
	const k = Math.min(n, NLESSONS);
	return {
		known: ORDER.slice(0, k * 2),
		fresh: n <= NLESSONS ? ORDER.slice((n - 1) * 2, n * 2) : []
	};
}

/** Which helper level (index into LEVELS) a lesson's practice runs at. */
export function levelFor(n: number): number {
	return n <= 3 ? 0 : n <= 6 ? 1 : n <= 9 ? 2 : n <= 11 ? 3 : 4;
}

/** The end-of-lesson test always runs at "Blind letters" or harder: no code, no chart, no hints. */
export function testLevelFor(n: number): number {
	return Math.max(3, levelFor(n));
}

export function lessonName(lesson: number): string {
	return lesson <= NLESSONS ? `Lesson ${lesson}` : 'Free play';
}

export function isPrefix(s: string): boolean {
	return CODES.some((c) => c.startsWith(s));
}

const rnd = (n: number) => Math.floor(Math.random() * n);
const pickFrom = <T>(a: T[]): T => a[rnd(a.length)];
const allIn = (w: string, set: string[]) => [...w].every((c) => set.includes(c));
const hasAny = (w: string, set: string[]) => [...w].some((c) => set.includes(c));

/** A random letter group from the known letters, with every fresh letter placed in it. */
export function makeGroup(n: number, known: string[], fresh: string[]): string {
	const len = n <= 1 ? 3 : n <= 3 ? 3 + rnd(2) : n <= 6 ? 4 : 4 + rnd(2);
	const a = Array.from({ length: len }, () => pickFrom(known));
	const idx: number[] = [];
	while (idx.length < Math.min(fresh.length, len)) {
		const j = rnd(len);
		if (!idx.includes(j)) idx.push(j);
	}
	idx.forEach((j, k) => (a[j] = fresh[k]));
	return a.join('');
}

/** A real word (80% of the time, when one fits) or a random group to practise. */
export function makeWord(n: number, known: string[], fresh: string[], used: Set<string>): string {
	const pool = WORDS.filter(
		(w) =>
			allIn(w, known) &&
			(!fresh.length || hasAny(w, fresh)) &&
			!used.has(w) &&
			(fresh.length || w.length >= 4)
	);
	let w =
		pool.length && Math.random() < 0.8
			? pickFrom(pool)
			: makeGroup(n, known.length ? known : ORDER, fresh);
	if (!fresh.length && w.length < 4) w = makeGroup(n, known, fresh);
	return w;
}

/** Morse binary tree layout: each code prefix is a node, dots go left, dashes go right. */
export const TREE_W = 340;
export const TREE_H = 176;

export function treePos(path: string): { x: number; y: number } {
	const d = path.length;
	let v = 0;
	for (const ch of path) v = v * 2 + (ch === '-' ? 1 : 0);
	return { x: ((v + 0.5) / 2 ** d) * TREE_W, y: 16 + d * 36 };
}

/** Every code prefix, shortest first, starting with the root (""). */
export const TREE_NODES: string[] = (() => {
	const seen = new Set<string>(['']);
	for (const c of CODES) for (let i = 1; i <= c.length; i++) seen.add(c.slice(0, i));
	return [...seen].sort((a, b) => a.length - b.length);
})();

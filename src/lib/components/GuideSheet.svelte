<script lang="ts">
	import * as Sheet from '#lib/components/ui/sheet/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import type { Game } from '#lib/game.svelte.js';
	import {
		ABBREV,
		KIND_SIG,
		KIND_WORDS,
		PROSIGNS,
		QCODES,
		SHORT,
		prosign,
		type Signal
	} from '#lib/signals.js';
	import MorseCode from './MorseCode.svelte';
	import TimingLine from './TimingLine.svelte';

	let { game }: { game: Game } = $props();

	const timing: [string, string, string][] = [
		['Dot', '1 unit', '.'],
		['Dash', '3 units', '-'],
		['Gap inside a letter', '1 unit', '.,.'],
		['Gap between letters', '3 units', '.;.'],
		['Gap between words', '7 units', './.']
	];
	const turnEnds = ['K', 'KN', 'AR', 'SK'].map(prosign);
</script>

{#snippet signalRow(s: Signal)}
	<div class="grid grid-cols-[64px_1fr] items-center gap-x-3 gap-y-1 border-t py-2">
		<div class="text-lg font-extrabold text-gold">{s.label}</div>
		<div>
			{#if s.code}<MorseCode code={s.code} size="sm" class="mb-1 justify-start" />{/if}
			<div class="text-sm">{s.meaning}</div>
		</div>
	</div>
{/snippet}

<Sheet.Root
	open={game.guideOpen}
	onOpenChange={(open) => (open ? game.openGuide() : game.closeGuide())}
>
	<Sheet.Content
		side="right"
		showCloseButton={false}
		class="gap-0 overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-xl"
	>
		<Sheet.Header
			class="sticky top-0 z-10 flex-row items-start justify-between gap-3 border-b bg-popover pt-[max(1rem,env(safe-area-inset-top))]"
		>
			<div class="flex flex-col gap-1">
				<Sheet.Title class="text-xl text-gold">Morse guide</Sheet.Title>
				<Sheet.Description>Timing, mistakes, procedure signals and Q-codes.</Sheet.Description>
			</div>
			<Button onclick={() => game.closeGuide()}>Close</Button>
		</Sheet.Header>

		<div
			class="px-4 pb-8 text-[15px] [&_h3]:mt-6 [&_h3]:mb-1.5 [&_h3]:text-[17px] [&_h3]:font-semibold [&_h3]:text-copper [&_p]:my-1.5"
		>
			<h3>Timing</h3>
			<p>Count in units. One unit is the length of one dot.</p>
			{#each timing as [a, b, p] (a)}
				<div class="flex items-center justify-between gap-2.5 border-t py-2">
					<span><b class="text-gold">{a}</b> · {b}</span>
					<TimingLine pattern={p} />
				</div>
			{/each}
			<p class="mt-3">Example: HI TO</p>
			<TimingLine pattern=".,.,.,.;.,./-;-,-,-" />
			<p class="text-[13px] text-muted-foreground">
				The word PARIS is 50 units long. At 12 words a minute, one unit is 0.1 second.
			</p>
			<p>
				Beginners often send each letter fast, but leave longer gaps between letters. This is the
				Farnsworth method. It helps you hear a letter as one sound, not as a list of dots and
				dashes.
			</p>
			<p class="text-[13px] text-muted-foreground">
				In this game, a tap is a dot and a hold is a dash. The letter locks in after about 1 second
				of rest.
			</p>

			<h3>Mistakes</h3>
			<p>
				Send eight dots fast. This is the error signal. It means: ignore what I just sent. Then send
				the last word again, correctly, and carry on.
			</p>
			<p>Do not stop and go quiet. The other person does not know what went wrong.</p>
			<p>If you did not hear something, ask. Send the question mark (IMI), or send AGN (again).</p>
			<p class="text-[13px] text-muted-foreground">
				In this game, a wrong letter shakes the word. Try the letter again.
			</p>

			<h3>Ending a sentence or a turn</h3>
			<p>
				Formal text uses the full stop (AAA). On the radio, most people skip it. They use a longer
				pause, or BT, between thoughts.
			</p>
			<p>At the end of your turn, send one of these:</p>
			{#each turnEnds as s (s.label)}{@render signalRow(s)}{/each}
			<p class="mt-2.5 text-[13px] text-muted-foreground">
				Prosigns are sent as one letter. There is no letter gap inside. AR is one run of five
				symbols, not A then R.
			</p>
			<div class="my-2 rounded-lg border bg-card px-3 py-2 text-sm">
				<b class="font-mono text-gold">CQ CQ DE MYCALL K</b><br />I call any station. I am MYCALL.
				Go ahead.
			</div>
			<div class="my-2 rounded-lg border bg-card px-3 py-2 text-sm">
				<b class="font-mono text-gold">MYCALL DE HERCALL R TNX ES 73 SK</b><br />Received. Thanks
				and best regards. I am finished.
			</div>
			<p class="text-[13px] text-muted-foreground">
				73 means best regards. 88 means love and kisses. Numbers come after the letter lessons.
			</p>

			<h3>All procedure signals</h3>
			{#each PROSIGNS as s (s.label)}{@render signalRow(s)}{/each}

			<h3>Q-codes</h3>
			<p class="text-[13px] text-muted-foreground">
				Add a question mark to turn a Q-code into a question. QRS? means: shall I send slower?
			</p>
			{#each QCODES as s (s.label)}{@render signalRow(s)}{/each}

			<h3>Short words</h3>
			{#each SHORT as s (s.label)}{@render signalRow(s)}{/each}

			<Separator class="my-6" />
			<h3 class="mt-0!">Practise</h3>
			<div class="flex flex-col gap-2">
				<Button size="lg" class="w-full" onclick={() => game.startDrill(KIND_SIG, PROSIGNS)}>
					Practise procedure signals
				</Button>
				<Button size="lg" class="w-full" onclick={() => game.startDrill(KIND_WORDS, ABBREV)}>
					Practise words and Q-codes
				</Button>
			</div>
		</div>
	</Sheet.Content>
</Sheet.Root>

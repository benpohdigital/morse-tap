<script lang="ts">
	import * as Sheet from '#lib/components/ui/sheet/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { cn } from '#lib/utils.js';
	import { ALL_CHARS, CHAR_WPM, MORSE } from '#lib/morse.js';
	import { charsUnlocked } from '#lib/course.js';
	import {
		PRACTICE_MINUTES,
		type Game,
		type PracticeMode,
		type PracticePrefs
	} from '#lib/game.svelte.js';
	import MorseCode from './MorseCode.svelte';

	let { game }: { game: Game } = $props();

	let picked = $state<string[]>([]);
	let minutes = $state(2);
	let mode = $state<PracticeMode>('both');
	let replays = $state<number | null>(1);
	let hints = $state(false);
	let speed = $state(100);

	// Fill in the last choices each time the sheet opens.
	$effect(() => {
		if (!game.practiceOpen) return;
		const p = game.practicePrefs();
		picked = p.letters;
		minutes = p.minutes;
		mode = p.mode;
		replays = p.replays;
		hints = p.hints;
		speed = p.speed;
	});

	const MODES: [PracticeMode, string][] = [
		['send', 'Send'],
		['listen', 'Listen'],
		['both', 'Listen + send']
	];
	const REPLAYS: [number | null, string][] = [
		[0, 'Off'],
		[1, '1'],
		[2, '2'],
		[null, '∞']
	];

	let prefs = $derived<PracticePrefs>({ letters: picked, minutes, mode, replays, hints, speed });

	let learned = $derived(charsUnlocked(game.best));

	function toggle(l: string) {
		picked = picked.includes(l) ? picked.filter((x) => x !== l) : [...picked, l];
	}
</script>

<Sheet.Root
	open={game.practiceOpen}
	onOpenChange={(open) => (open ? game.openPractice() : game.closePractice())}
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
				<Sheet.Title class="text-xl text-gold">Timed practice</Sheet.Title>
				<Sheet.Description>
					Pick letters and a time. Then hear a word, send a word, until time runs out. No helpers.
				</Sheet.Description>
			</div>
			<Button variant="outline" onclick={() => game.closePractice()}>Close</Button>
		</Sheet.Header>

		<div class="flex flex-col gap-5 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
			<section>
				<div class="mb-2 flex flex-wrap items-center justify-between gap-2">
					<h3 class="font-bold">
						Characters <span class="text-muted-foreground">({picked.length})</span>
					</h3>
					<div class="flex gap-1.5">
						<Button variant="outline" size="sm" onclick={() => (picked = [...learned])}>
							Learned
						</Button>
						<Button variant="outline" size="sm" onclick={() => (picked = [...ALL_CHARS])}>
							All
						</Button>
						<Button variant="outline" size="sm" onclick={() => (picked = [])}>Clear</Button>
					</div>
				</div>
				<div class="grid grid-cols-4 gap-1.5 sm:grid-cols-6" role="group" aria-label="Characters">
					{#each ALL_CHARS as l (l)}
						{@const on = picked.includes(l)}
						<button
							type="button"
							aria-pressed={on}
							onclick={() => toggle(l)}
							class={cn(
								'flex flex-col items-center gap-1 rounded-lg border-2 py-1.5 transition-colors',
								on ? 'border-gold bg-gold/15' : 'border-border opacity-60 hover:opacity-100'
							)}
						>
							<b class={cn('text-lg leading-none', on ? 'text-gold' : 'text-foreground')}>{l}</b>
							<MorseCode code={MORSE[l]} size="xs" class="h-2.5" />
						</button>
					{/each}
				</div>
				<p class="mt-2 text-xs text-muted-foreground">
					In learning order: letters, then numbers and punctuation. Ones you haven't reached yet are
					fine too.
				</p>
			</section>

			{#snippet choice<T>(label: string, options: [T, string][], value: T, set: (v: T) => void)}
				<section>
					<h3 class="mb-2 font-bold">{label}</h3>
					<div
						class="grid gap-1.5"
						style:grid-template-columns="repeat({options.length}, minmax(0, 1fr))"
						role="group"
						aria-label={label}
					>
						{#each options as [v, text] (text)}
							<Button
								variant={value === v ? 'default' : 'outline'}
								aria-pressed={value === v}
								onclick={() => set(v)}
							>
								{text}
							</Button>
						{/each}
					</div>
				</section>
			{/snippet}

			{@render choice('Mode', MODES, mode, (v) => (mode = v))}
			{#if mode !== 'send'}
				{@render choice('Replays per word', REPLAYS, replays, (v) => (replays = v))}
			{/if}
			{@render choice(
				'Hints',
				[
					[true, 'On (−5 each)'],
					[false, 'Off']
				],
				hints,
				(v) => (hints = v)
			)}

			<section>
				<div class="mb-2 flex items-baseline justify-between">
					<h3 class="font-bold"><label for="practice-speed">Speed</label></h3>
					<span class="text-sm text-muted-foreground tabular-nums">
						<b class="text-gold">{speed}%</b> · letters at {Math.round((CHAR_WPM * speed) / 100)} wpm
					</span>
				</div>
				<input
					id="practice-speed"
					type="range"
					min="50"
					max="100"
					step="5"
					bind:value={speed}
					class="w-full accent-gold"
				/>
				<p class="mt-1 text-xs text-muted-foreground">
					Slows the sound, and gives you longer to finish each letter you send.
				</p>
			</section>

			<section>
				<h3 class="mb-2 font-bold">How long</h3>
				<div class="grid grid-cols-4 gap-1.5" role="group" aria-label="Session length">
					{#each PRACTICE_MINUTES as m (m)}
						<Button
							variant={minutes === m ? 'default' : 'outline'}
							aria-pressed={minutes === m}
							onclick={() => (minutes = m)}
						>
							{m} min
						</Button>
					{/each}
				</div>
			</section>

			<div class="flex flex-wrap gap-2.5">
				<Button
					size="lg"
					class="flex-1"
					disabled={!picked.length}
					onclick={() => game.startPractice(prefs)}
				>
					{game.practicing ? 'Restart practice' : 'Start practice'}
				</Button>
				{#if game.practicing}
					<Button size="lg" variant="outline" onclick={() => game.endPractice()}>End now</Button>
				{/if}
			</div>
		</div>
	</Sheet.Content>
</Sheet.Root>

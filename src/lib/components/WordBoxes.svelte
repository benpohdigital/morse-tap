<script lang="ts">
	import { cn } from '#lib/utils.js';
	import { MORSE } from '#lib/morse.js';
	import type { Game } from '#lib/game.svelte.js';
	import MorseCode from './MorseCode.svelte';

	let { game }: { game: Game } = $props();

	type Box = { ch: string; code: string; state: 'done' | 'cur' | 'pend' };

	let boxes = $derived.by<Box[]>(() => {
		if (!game.step) return [];
		if (game.proCode)
			return [{ ch: game.word, code: game.proCode, state: game.idx >= 1 ? 'done' : 'cur' }];
		return [...game.word].map((ch, i) => ({
			ch,
			code: MORSE[ch],
			state: i < game.idx ? 'done' : i === game.idx ? 'cur' : 'pend'
		}));
	});

	// Listening: the word is what you're copying, so only letters already named show,
	// and a hint reveals just the current one.
	let hideCode = $derived((game.lvl >= 1 || game.listening) && !game.hinting);
	let hideLetters = $derived((game.wordHidden || game.listening) && !game.hinting);
	let hidePending = $derived(game.listening);
</script>

{#key game.shakeCount}
	<div
		class={cn(
			'flex min-h-[92px] justify-center gap-1.5 pt-1.5 pb-1',
			game.shakeCount && 'animate-shake'
		)}
		aria-live="polite"
	>
		{#each boxes as b, i (i)}
			<div
				class={cn(
					'min-w-0 rounded-xl border-2 bg-card pt-1.5 pb-1 text-center',
					game.proCode ? 'flex-none px-4' : 'max-w-14 flex-1',
					b.state === 'done' && 'border-ok bg-ok-surface',
					b.state === 'cur' && 'border-copper'
				)}
			>
				<span
					class={cn(
						'block text-[28px] leading-tight font-extrabold',
						b.state === 'done' && 'text-ok',
						b.state === 'pend' && 'text-muted-foreground',
						b.state !== 'done' && hideLetters && 'invisible',
						b.state === 'pend' && hidePending && 'invisible'
					)}
				>
					{b.ch}
				</span>
				<MorseCode
					code={b.code}
					size="xs"
					class={cn(
						'mt-0.5 h-3',
						(b.state === 'done' || hideCode || (b.state === 'pend' && hidePending)) && 'invisible'
					)}
				/>
			</div>
		{/each}
	</div>
{/key}

<!-- The meaning would give away a signal you're copying by ear. -->
{#if game.meaning && !game.listening}
	<p class="pb-1.5 text-center text-[13px] text-muted-foreground">{game.meaning}</p>
{/if}

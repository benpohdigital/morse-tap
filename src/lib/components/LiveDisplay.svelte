<script lang="ts">
	import { cn } from '#lib/utils.js';
	import type { Game } from '#lib/game.svelte.js';
	import MorseCode from './MorseCode.svelte';

	let { game }: { game: Game } = $props();

	let text = $derived(game.flash?.text ?? game.liveText);
	// From level 3 the live letter is hidden; only the right/wrong flash shows.
	// While listening, the code can show as it plays but the letter is yours to name.
	let hidden = $derived(!game.flash && (game.lvl >= 3 || game.listening) && !game.hinting);
</script>

<div
	class="flex h-[76px] items-center justify-center gap-4 rounded-2xl border bg-card px-4"
	aria-hidden="true"
>
	<div class="flex min-w-0 flex-1 justify-end">
		<MorseCode
			code={game.live}
			size={game.live.length > 5 ? 'lg' : 'xl'}
			ghostLast={!!game.ghost}
		/>
	</div>
	<div
		class={cn(
			'min-w-16 text-center leading-none font-extrabold whitespace-nowrap text-gold',
			text.length > 1 && text !== '…' ? 'text-[32px]' : 'text-5xl',
			game.flash?.ok === true && 'text-ok',
			game.flash?.ok === false && 'text-bad',
			hidden && 'invisible'
		)}
	>
		{text || ' '}
	</div>
</div>

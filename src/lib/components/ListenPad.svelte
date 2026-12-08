<script lang="ts">
	import Play from '@lucide/svelte/icons/play';
	import { Button } from '#lib/components/ui/button/index.js';
	import type { Game } from '#lib/game.svelte.js';

	let { game }: { game: Game } = $props();

	// Letters A–Z, then numbers, then punctuation, so each is quick to find.
	const group = (c: string) => (/[A-Z]/.test(c) ? 0 : /\d/.test(c) ? 1 : 2);
	let letters = $derived(
		game.options ??
			[...game.known].sort(
				(a, b) =>
					group(a) - group(b) ||
					'1234567890'.indexOf(a) - '1234567890'.indexOf(b) ||
					a.localeCompare(b)
			)
	);
	let cols = $derived(letters.length <= 4 ? letters.length : letters.length <= 12 ? 4 : 6);
</script>

<div
	class="flex flex-1 flex-col items-center justify-center gap-3 rounded-[20px] border-2 bg-[radial-gradient(circle_at_50%_40%,#2a1f17,#17110d)] p-3 text-center"
>
	<div class="text-[15px] text-muted-foreground">
		<b class="mb-0.5 block text-xl text-copper">Listen, then pick each letter</b>
		{#if game.muted}
			Sound is off. Turn it on to hear the word.
		{:else}
			Type on a keyboard too. Space plays it again.
		{/if}
	</div>
	<div
		class="grid w-full max-w-[420px] gap-1.5"
		style:grid-template-columns="repeat({cols}, minmax(0, 1fr))"
	>
		{#each letters as l (l)}
			<Button
				variant="outline"
				class="h-11 text-lg font-bold text-copper"
				disabled={game.busy}
				onclick={() => game.answer(l)}
			>
				{l}
			</Button>
		{/each}
	</div>
	<Button
		variant="secondary"
		disabled={game.busy || game.playsLeft <= 0}
		onclick={() => game.replay()}
	>
		<Play />
		{game.playsLeft === Infinity
			? 'Play again'
			: game.playsLeft > 0
				? 'Play again (1 left)'
				: 'No replays left'}
	</Button>
</div>

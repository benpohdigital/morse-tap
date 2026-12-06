<script lang="ts">
	import BookOpen from '@lucide/svelte/icons/book-open';
	import Volume2 from '@lucide/svelte/icons/volume-2';
	import VolumeX from '@lucide/svelte/icons/volume-x';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import type { Game } from '#lib/game.svelte.js';

	let { game }: { game: Game } = $props();
</script>

<header class="flex items-center gap-2 pt-1 pb-1.5">
	<div class="min-w-0 flex-1">
		<div class="font-bold tracking-wide">{game.roundLabel}</div>
		<div class="truncate text-xs text-muted-foreground">{game.levelLabel}</div>
	</div>
	<div class="min-w-[3.2em] text-right font-bold text-gold tabular-nums" aria-label="Score">
		{game.score}
	</div>
	<Button variant="outline" disabled={game.testing} onclick={() => game.hint()}>
		{game.hintLabel}
	</Button>
	<Button
		variant="outline"
		size="icon"
		aria-label="Open the Morse guide"
		onclick={() => game.openGuide()}
	>
		<BookOpen />
	</Button>
	<Button
		variant="outline"
		size="icon"
		aria-label={game.muted ? 'Turn sound on' : 'Turn sound off'}
		aria-pressed={!game.muted}
		onclick={() => game.toggleMute()}
	>
		{#if game.muted}<VolumeX />{:else}<Volume2 />{/if}
	</Button>
</header>

{#if game.showKnown}
	<div class="flex flex-wrap justify-center gap-1 pb-1.5" aria-label="Letters learned so far">
		{#each game.known as l (l)}
			{@const isNew = game.fresh.includes(l)}
			<Badge
				variant={isNew ? 'default' : 'outline'}
				class={isNew ? 'min-w-6 bg-gold text-primary-foreground' : 'min-w-6 text-copper'}
			>
				{l}
			</Badge>
		{/each}
	</div>
{/if}

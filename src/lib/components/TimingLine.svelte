<script lang="ts">
	/**
	 * Draws a timing pattern to scale. "." dot (1 unit), "-" dash (3 units),
	 * "," gap inside a letter (1), ";" gap between letters (3), "/" gap between words (7).
	 */
	let { pattern }: { pattern: string } = $props();

	const UNIT = 7;
	const GAPS: Record<string, number> = { ',': 1, ';': 3, '/': 7 };
</script>

<div class="flex h-5 flex-none items-center" aria-hidden="true">
	{#each pattern as c, i (i)}
		{#if c === '.'}
			<i class="block h-2.5 rounded-full bg-copper" style:width="{UNIT}px"></i>
		{:else if c === '-'}
			<i class="block h-2.5 rounded-[1px] bg-copper" style:width="{UNIT * 3}px"></i>
		{:else}
			<span
				class="block h-2.5 border-b-2 border-dotted border-muted-foreground"
				style:width="{UNIT * GAPS[c]}px"
			></span>
		{/if}
	{/each}
</div>

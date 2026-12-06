<script lang="ts">
	import { cn } from '#lib/utils.js';
	import { DECODE, TREE_H, TREE_NODES, TREE_W, treePos } from '#lib/morse.js';
	import type { Game } from '#lib/game.svelte.js';

	let { game }: { game: Game } = $props();

	let wrap: HTMLDivElement;

	const nodes = TREE_NODES.map((p) => ({
		p,
		pos: treePos(p),
		parent: p ? treePos(p.slice(0, -1)) : null,
		letter: DECODE[p]
	}));

	let s = $derived(game.live);
	let hidden = $derived(game.lvl >= 3 && !game.hinting);

	// Level 2 ("Chart fading"): the chart fades out over 14s each step. Hints bring it back.
	$effect(() => {
		void game.stepCount;
		const fade = game.lvl === 2;
		wrap.style.transition = 'none';
		wrap.style.opacity = '1';
		if (fade) {
			void wrap.offsetWidth;
			wrap.style.transition = 'opacity 14s linear';
			wrap.style.opacity = '0';
		}
	});
</script>

<div
	bind:this={wrap}
	class={cn(
		'mt-2.5 mb-1.5 rounded-xl border border-[#4a3523] bg-[#1c130e] px-1.5 pt-2 pb-1.5',
		hidden && 'invisible',
		game.hinting && 'opacity-100! transition-opacity! duration-200!'
	)}
>
	<svg
		viewBox="0 0 {TREE_W} {TREE_H}"
		class="block h-auto w-full"
		role="img"
		aria-label="Morse code tree: circle is a tap on the left, rectangle is a hold on the right"
	>
		{#each nodes as n (n.p)}
			{#if n.parent}
				{@const on = s.startsWith(n.p)}
				<line
					x1={n.parent.x}
					y1={n.parent.y}
					x2={n.pos.x}
					y2={n.pos.y}
					stroke={on ? 'var(--copper)' : '#5a4230'}
					stroke-width={on ? 2.5 : 1.5}
				/>
			{/if}
		{/each}
		{#each nodes as n (n.p)}
			{@const on = s.startsWith(n.p)}
			{@const cur = n.p === s}
			{@const locked = !!n.p && !game.known.includes(n.letter)}
			{@const opacity = cur ? 1 : locked ? (on ? 0.5 : 0.15) : on ? 1 : 0.8}
			{@const fill = cur ? 'var(--gold)' : 'var(--copper)'}
			{@const stroke = cur ? '#fff3d6' : 'none'}
			{#if !n.p}
				<circle cx={n.pos.x} cy={n.pos.y} r="4" {fill} {opacity} />
			{:else if n.p.endsWith('.')}
				<circle cx={n.pos.x} cy={n.pos.y} r="9" {fill} {opacity} {stroke} stroke-width="1.5" />
			{:else}
				<rect
					x={n.pos.x - 9.5}
					y={n.pos.y - 7}
					width="19"
					height="14"
					rx="1.5"
					{fill}
					{opacity}
					{stroke}
					stroke-width="1.5"
				/>
			{/if}
			{#if n.p}
				<text
					x={n.pos.x}
					y={n.pos.y + 0.5}
					fill="#1a110b"
					opacity={locked ? 0.3 : 1}
					text-anchor="middle"
					dominant-baseline="central"
					class="pointer-events-none text-[10px] font-bold"
				>
					{n.letter}
				</text>
			{/if}
		{/each}
	</svg>
	<p class="mt-0.5 text-center text-[11px] text-muted-foreground">
		Circle = tap (left) · rectangle = hold (right) · faint = not learned yet
	</p>
</div>

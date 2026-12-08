<script lang="ts">
	import type { Snippet } from 'svelte';
	import { cn } from '#lib/utils.js';
	import type { Game } from '#lib/game.svelte.js';
	import ListenPad from './ListenPad.svelte';

	let { game, children }: { game: Game; children?: Snippet } = $props();

	function onpointerdown(e: PointerEvent) {
		e.preventDefault();
		try {
			(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
		} catch {
			/* not supported */
		}
		game.down();
	}

	function onkeydown(e: KeyboardEvent) {
		if (game.guideOpen) return;
		if (game.listening && !game.busy && !e.metaKey && !e.ctrlKey && !e.altKey) {
			// Type the letters you hear; Space or Enter plays the word again.
			if (/^[a-z0-9.,?/]$/i.test(e.key)) {
				e.preventDefault();
				game.answer(e.key.toUpperCase());
			} else if (e.code === 'Space' || e.key === 'Enter') {
				e.preventDefault();
				if (!e.repeat) game.replay();
			}
			return;
		}
		if (e.code !== 'Space') return;
		// Let Space press a focused button while an overlay is up.
		if (game.busy && e.target instanceof HTMLButtonElement) return;
		e.preventDefault();
		if (!e.repeat) game.down();
	}

	function onkeyup(e: KeyboardEvent) {
		if (e.code !== 'Space' || game.guideOpen) return;
		if (game.busy && e.target instanceof HTMLButtonElement) return;
		e.preventDefault();
		game.up();
	}
</script>

<svelte:document {onkeydown} {onkeyup} />

<div class="relative flex min-h-[190px] flex-1">
	{#if game.listening}
		<ListenPad {game} />
	{:else}
		<div
			role="button"
			tabindex="-1"
			aria-label="Morse key. Tap for a dot, hold for a dash."
			class={cn(
				'flex flex-1 cursor-pointer touch-none flex-col items-center justify-center gap-4 rounded-[20px] border-2 text-center text-[15px] text-muted-foreground transition-[background,border-color] duration-75 select-none',
				'bg-[radial-gradient(circle_at_50%_40%,#2a1f17,#17110d)]',
				game.pressing &&
					'border-copper bg-[radial-gradient(circle_at_50%_50%,#5a3d22,#2a1d12)] text-foreground',
				game.dashing && 'border-gold bg-[radial-gradient(circle_at_50%_50%,#7d5a2b,#3a2814)]'
			)}
			{onpointerdown}
			onpointerup={() => game.up()}
			onpointercancel={() => game.up()}
			oncontextmenu={(e) => e.preventDefault()}
		>
			<div
				class={cn(
					'pointer-events-none h-[84px] w-[84px] rounded-full border-4 border-copper transition-[width,border-radius,background,border-color] duration-150',
					game.pressing && 'bg-copper',
					game.dashing && 'w-[170px] rounded-[3px] border-gold bg-gold'
				)}
			></div>
			<div class="pointer-events-none">
				<b class="mb-1 block text-xl text-copper">TAP = circle · HOLD = rectangle</b>
				Pause to lock in the letter
			</div>
		</div>
	{/if}
	{@render children?.()}
</div>

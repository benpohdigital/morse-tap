<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import Lock from '@lucide/svelte/icons/lock';
	import * as Sheet from '#lib/components/ui/sheet/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { cn } from '#lib/utils.js';
	import { LEVELS, MORSE } from '#lib/morse.js';
	import { COURSE, NCOURSE } from '#lib/course.js';
	import type { Game } from '#lib/game.svelte.js';
	import MorseCode from './MorseCode.svelte';

	let { game }: { game: Game } = $props();

	// Lessons grouped under their section, numbered from 1 across the whole course.
	const sections = COURSE.reduce<{ name: string; lessons: number[] }[]>((acc, l, i) => {
		const last = acc.at(-1);
		if (last?.name === l.section) last.lessons.push(i + 1);
		else acc.push({ name: l.section, lessons: [i + 1] });
		return acc;
	}, []);
	let done = $derived(Math.min(game.best - 1, NCOURSE));
</script>

<Sheet.Root
	open={game.lessonsOpen}
	onOpenChange={(open) => (open ? game.openLessons() : game.closeLessons())}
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
				<Sheet.Title class="text-xl text-gold">Lessons</Sheet.Title>
				<Sheet.Description>
					{done} of {NCOURSE} done. Go back to any lesson you've unlocked.
				</Sheet.Description>
			</div>
			<Button variant="outline" onclick={() => game.closeLessons()}>Close</Button>
		</Sheet.Header>

		<div class="p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
			{#each sections as sec (sec.name)}
				{#if sec.name !== 'Free play'}
					<h3
						class="mt-4 mb-2 text-sm font-semibold tracking-wide text-copper uppercase first:mt-0"
					>
						{sec.name}
					</h3>
				{:else}
					<div class="mt-4"></div>
				{/if}
				<ol class="flex flex-col gap-1.5">
					{#each sec.lessons as n (n)}
						{@const L = COURSE[n - 1]}
						{@const locked = n > game.best}
						{@const isDone = n < game.best && L.kind !== 'free'}
						{@const current = n === game.lesson}
						{@const fresh = L.kind === 'chars' ? L.fresh : []}
						<li>
							<button
								type="button"
								disabled={locked}
								aria-current={current ? 'step' : undefined}
								onclick={() => game.goToLesson(n)}
								class={cn(
									'flex w-full items-center gap-3 rounded-xl border-2 bg-card px-3 py-2.5 text-left transition-colors',
									current ? 'border-gold' : 'border-border',
									locked ? 'cursor-not-allowed opacity-45' : 'hover:border-copper'
								)}
							>
								<span
									class={cn(
										'flex size-8 flex-none items-center justify-center rounded-full border-2 text-sm font-bold',
										isDone && 'border-ok bg-ok-surface text-ok',
										current && !isDone && 'border-gold text-gold',
										locked && 'text-muted-foreground'
									)}
								>
									{#if locked}<Lock class="size-4" />{:else if isDone}<Check
											class="size-4"
										/>{:else}{n}{/if}
								</span>
								<span class="min-w-0 flex-1">
									<span class="flex items-center gap-2 font-bold">
										{L.name}
										{#if current}<span class="text-xs font-normal text-gold">You're here</span>{/if}
									</span>
									<span class="block text-xs text-muted-foreground">
										{#if L.kind === 'free'}
											All 26 letters, helpers hidden
										{:else if L.kind === 'signals'}
											{L.items.map((i) => i.label).join(' · ')}
										{:else}
											{LEVELS[L.level]}{locked ? ' · locked' : isDone ? ' · done' : ''}
										{/if}
									</span>
								</span>
								{#if fresh.length}
									<span class="flex max-w-[45%] flex-none flex-wrap justify-end gap-x-3 gap-y-1">
										{#each fresh as l (l)}
											<span class="flex flex-col items-center gap-0.5">
												<b class="text-lg leading-none text-gold">{l}</b>
												<MorseCode code={MORSE[l]} size="xs" class="h-2.5" />
											</span>
										{/each}
									</span>
								{/if}
							</button>
						</li>
					{/each}
				</ol>
			{/each}

			<h3 class="mt-6 mb-2 text-sm font-semibold tracking-wide text-copper uppercase">On air</h3>
			<div class="rounded-xl border-2 bg-card px-3 py-3">
				<div class="font-bold">QSO simulator</div>
				<p class="mt-0.5 mb-2.5 text-sm text-muted-foreground">
					A whole contact with a pretend station: copy its CQ and report by ear, answer it with the
					key, then log it. Best after the Radio procedure lessons.
				</p>
				<Button href="/qso" class="w-full">Go on air</Button>
			</div>
		</div>
	</Sheet.Content>
</Sheet.Root>

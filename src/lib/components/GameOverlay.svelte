<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.js';
	import { MORSE, NLESSONS, PASS, lessonName } from '#lib/morse.js';
	import type { Game } from '#lib/game.svelte.js';
	import MorseCode from './MorseCode.svelte';

	let { game }: { game: Game } = $props();

	let o = $derived(game.overlay);
	let primary = $state<HTMLElement | null>(null);

	// Move focus to the main action so Enter (or Space) continues.
	$effect(() => {
		if (o) primary?.focus({ preventScroll: true });
	});
</script>

{#if o}
	<div
		class="absolute inset-0 flex flex-col items-center justify-center gap-2.5 overflow-auto rounded-[20px] border-2 bg-background/95 p-4 text-center"
		role="dialog"
		aria-modal="false"
		aria-labelledby="ov-title"
	>
		{#if o.kind === 'welcome'}
			<h2 id="ov-title" class="text-2xl font-bold text-gold">Morse Tap</h2>
			<p class="max-w-[30em] text-[15px]">
				<b>Tap</b> for a circle (dot). <b>Hold</b> for a rectangle (dash). Pause to lock in the letter.
				You learn the most common letters first, two at a time.
			</p>
			<div class="mt-1 flex flex-wrap justify-center gap-2.5">
				{#if o.savedLesson}
					<Button bind:ref={primary} size="lg" onclick={() => game.continueSaved()}>
						Continue · {lessonName(o.savedLesson)}
					</Button>
					<Button variant="outline" size="lg" onclick={() => game.startOver()}>Start over</Button>
				{:else}
					<Button bind:ref={primary} size="lg" onclick={() => game.startOver()}>Start</Button>
				{/if}
			</div>
		{:else if o.kind === 'lessonIntro'}
			{#if o.fresh.length}
				<h2 id="ov-title" class="text-2xl font-bold text-gold">{o.title}</h2>
				<p class="text-[15px]">
					{o.repeat ? 'Practise these again:' : 'New letters. Learn each shape, then practise.'}
				</p>
				<div class="flex justify-center gap-6">
					{#each o.fresh as l (l)}
						<div>
							<b class="block text-[44px] leading-tight text-gold">{l}</b>
							<MorseCode code={MORSE[l]} size="md" class="mt-1 h-4" />
						</div>
					{/each}
				</div>
			{:else}
				<h2 id="ov-title" class="text-2xl font-bold text-gold">Free play</h2>
				<p class="text-[15px]">You know all 26 letters. Words with hidden helpers.</p>
			{/if}
			<Button bind:ref={primary} size="lg" class="mt-1" onclick={() => game.nextStep()}>
				Start
			</Button>
		{:else if o.kind === 'win'}
			<h2 id="ov-title" class="text-2xl font-bold text-gold">{o.word} ✓</h2>
			<div class="text-xl font-bold text-ok">+{o.pts}</div>
			{#if o.meaning}<p class="text-[15px]">{o.meaning}</p>{/if}
			<Button bind:ref={primary} size="lg" class="mt-1" onclick={() => game.nextStep()}>
				Next
			</Button>
		{:else if o.kind === 'testIntro'}
			<h2 id="ov-title" class="text-2xl font-bold text-gold">Test time</h2>
			<p class="max-w-[30em] text-[15px]">
				{o.count} words with no helpers: no code, no chart, no hints. Score {Math.round(
					PASS * 100
				)}% to pass the lesson.
			</p>
			<Button bind:ref={primary} size="lg" class="mt-1" onclick={() => game.nextStep()}>
				Start test
			</Button>
		{:else if o.kind === 'lessonEnd'}
			<h2 id="ov-title" class="text-2xl font-bold text-gold">
				{o.pass ? 'Lesson complete' : 'Almost there'}
			</h2>
			<div class="text-xl font-bold {o.pass ? 'text-ok' : 'text-gold'}">
				{o.pct}% {o.practicePct === null ? 'accurate' : 'on the test'}
			</div>
			{#if o.practicePct !== null}
				<div class="text-sm text-muted-foreground">Practice: {o.practicePct}%</div>
			{/if}
			<p class="text-[15px]">
				{#if !o.pass}
					You need {Math.round(PASS * 100)}% on the test to move on. Practise these letters again.
				{:else if o.lesson <= NLESSONS}
					Next: two new letters.
				{:else}
					Free play now. Keep going.
				{/if}
			</p>
			<Button bind:ref={primary} size="lg" class="mt-1" onclick={() => game.showLessonIntro()}>
				{o.pass ? 'Next lesson' : 'Repeat lesson'}
			</Button>
		{:else if o.kind === 'drillEnd'}
			<h2 id="ov-title" class="text-2xl font-bold text-gold">{o.drillKind} done</h2>
			<p class="text-[15px]">Open the guide at any time to read them again.</p>
			<div class="mt-1 flex flex-wrap justify-center gap-2.5">
				<Button bind:ref={primary} size="lg" onclick={() => game.drillAgain()}>Again</Button>
				<Button variant="outline" size="lg" onclick={() => game.backToLessons()}>
					Back to lessons
				</Button>
			</div>
		{/if}
	</div>
{/if}

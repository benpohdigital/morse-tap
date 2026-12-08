<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.js';
	import { MORSE, PASS } from '#lib/morse.js';
	import { isFree, lessonName } from '#lib/course.js';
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
				You learn the most common letters first, two at a time, by ear and by hand.
			</p>
			{#if o.savedLesson && o.warmup}
				<p class="max-w-[30em] text-[15px] text-muted-foreground">
					New day: start with a quick warm-up of the letters you already know.
				</p>
			{/if}
			<div class="mt-1 flex flex-wrap justify-center gap-2.5">
				{#if o.savedLesson && o.warmup}
					<Button bind:ref={primary} size="lg" onclick={() => game.continueSaved(true)}>
						Warm up · {lessonName(o.savedLesson)}
					</Button>
					<Button variant="outline" size="lg" onclick={() => game.continueSaved()}>
						Skip warm-up
					</Button>
					<Button variant="ghost" size="lg" onclick={() => game.startOver()}>Start over</Button>
				{:else if o.savedLesson}
					<Button bind:ref={primary} size="lg" onclick={() => game.continueSaved()}>
						Continue · {lessonName(o.savedLesson)}
					</Button>
					<Button variant="outline" size="lg" onclick={() => game.startOver()}>Start over</Button>
				{:else}
					<Button bind:ref={primary} size="lg" onclick={() => game.startOver()}>Start</Button>
				{/if}
			</div>
		{:else if o.kind === 'lessonIntro'}
			{#if o.items.length}
				<h2 id="ov-title" class="text-2xl font-bold text-gold">{o.title}</h2>
				<p class="max-w-[30em] text-[15px]">
					{o.repeat ? 'Practise these again:' : o.blurb}
				</p>
				<div class="grid w-full max-w-[420px] grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-left">
					{#each o.items as s (s.label)}
						<b class="text-lg leading-tight text-gold">{s.label}</b>
						<span class="text-sm leading-tight">
							{s.meaning}
							{#if s.code}<MorseCode
									code={s.code}
									size="xs"
									class="mt-0.5 h-2.5 justify-start"
								/>{/if}
						</span>
					{/each}
				</div>
			{:else if o.fresh.length}
				<h2 id="ov-title" class="text-2xl font-bold text-gold">{o.title}</h2>
				<p class="text-[15px]">
					{o.repeat
						? 'Practise these again:'
						: 'New characters. Learn each shape and sound, then copy by ear and send.'}
				</p>
				<div class="flex flex-wrap justify-center gap-x-6 gap-y-2">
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
		{:else if o.kind === 'warmupIntro'}
			<h2 id="ov-title" class="text-2xl font-bold text-gold">Warm-up</h2>
			<p class="max-w-[30em] text-[15px]">
				{o.heard} words to copy by ear, then {o.sent} to send, from the letters you've learned. No helpers.
				It doesn't count towards passing, it's just to wake your ears and fingers up.
			</p>
			<p class="text-lg font-bold tracking-[0.2em] text-gold">{o.letters.join(' ')}</p>
			<Button bind:ref={primary} size="lg" class="mt-1" onclick={() => game.nextStep()}>
				Start warm-up
			</Button>
		{:else if o.kind === 'warmupEnd'}
			<h2 id="ov-title" class="text-2xl font-bold text-gold">Warmed up</h2>
			<div class="text-xl font-bold {o.pct >= PASS * 100 ? 'text-ok' : 'text-gold'}">
				{o.pct}% accurate
			</div>
			<p class="max-w-[30em] text-[15px]">
				{o.pct >= PASS * 100
					? 'Still sharp. On to the lesson.'
					: 'A bit rusty. Open the guide any time to check a letter.'}
			</p>
			<Button bind:ref={primary} size="lg" class="mt-1" onclick={() => game.showLessonIntro()}>
				Start {lessonName(o.lesson)}
			</Button>
		{:else if o.kind === 'testIntro'}
			<h2 id="ov-title" class="text-2xl font-bold text-gold">Test time</h2>
			<p class="max-w-[30em] text-[15px]">
				{o.heard} words to copy by ear (one replay each), then {o.sent} to send. No code, no chart, no
				hints. Score {Math.round(PASS * 100)}% to pass the lesson.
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
					You need {Math.round(PASS * 100)}% on the test to move on. Practise these again.
				{:else if !isFree(o.lesson)}
					Next: {lessonName(o.lesson)}.
				{:else}
					Free play now. Keep going.
				{/if}
			</p>
			<Button bind:ref={primary} size="lg" class="mt-1" onclick={() => game.showLessonIntro()}>
				{o.pass ? 'Next lesson' : 'Repeat lesson'}
			</Button>
		{:else if o.kind === 'practiceEnd'}
			<h2 id="ov-title" class="text-2xl font-bold text-gold">Time's up</h2>
			<div class="text-xl font-bold text-ok">
				{o.words}
				{o.words === 1 ? 'word' : 'words'}
			</div>
			<div class="flex gap-6 text-[15px]">
				{#if o.heardPct !== null}
					<div>
						<div class="text-sm text-muted-foreground">By ear</div>
						<b class="text-lg">{o.heardPct}%</b>
					</div>
				{/if}
				{#if o.sentPct !== null}
					<div>
						<div class="text-sm text-muted-foreground">Sending</div>
						<b class="text-lg">{o.sentPct}%</b>
					</div>
				{/if}
			</div>
			<div class="mt-1 flex flex-wrap justify-center gap-2.5">
				<Button bind:ref={primary} size="lg" onclick={() => game.practiceAgain()}>Again</Button>
				<Button variant="outline" size="lg" onclick={() => game.openPractice()}>
					Change letters
				</Button>
				<Button variant="ghost" size="lg" onclick={() => game.backToLessons()}>
					Back to lessons
				</Button>
			</div>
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

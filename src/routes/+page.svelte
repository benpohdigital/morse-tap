<script lang="ts">
	import { onMount } from 'svelte';
	import { Game } from '#lib/game.svelte.js';
	import GameHeader from '#lib/components/GameHeader.svelte';
	import WordBoxes from '#lib/components/WordBoxes.svelte';
	import LiveDisplay from '#lib/components/LiveDisplay.svelte';
	import MorseTree from '#lib/components/MorseTree.svelte';
	import TapPad from '#lib/components/TapPad.svelte';
	import GameOverlay from '#lib/components/GameOverlay.svelte';
	import GuideSheet from '#lib/components/GuideSheet.svelte';
	import PracticeSheet from '#lib/components/PracticeSheet.svelte';
	import LessonsSheet from '#lib/components/LessonsSheet.svelte';

	const game = new Game();
	onMount(() => game.init());
</script>

<svelte:head>
	<title>Morse Tap</title>
	<meta
		name="description"
		content="Learn Morse code by tapping. Tap for a dot, hold for a dash, two new letters per lesson."
	/>
</svelte:head>

<main
	class="mx-auto flex min-h-dvh max-w-[560px] flex-col px-3.5 pt-[max(10px,env(safe-area-inset-top))] pb-[max(12px,env(safe-area-inset-bottom))] select-none"
>
	<GameHeader {game} />
	<WordBoxes {game} />
	<LiveDisplay {game} />
	<MorseTree {game} />
	<TapPad {game}>
		<GameOverlay {game} />
	</TapPad>
</main>

<GuideSheet {game} />
<PracticeSheet {game} />
<LessonsSheet {game} />

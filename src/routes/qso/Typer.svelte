<script lang="ts">
	/** Types text out one character at a time, with the block cursor following it. */
	let {
		text,
		cps = 14,
		delay = 0,
		cursor = true,
		ondone
	}: {
		text: string;
		/** Characters per second. */
		cps?: number;
		/** Milliseconds before typing starts. */
		delay?: number;
		/** Show the cursor once typing is finished. */
		cursor?: boolean;
		ondone?: () => void;
	} = $props();

	let n = $state(0);

	$effect(() => {
		n = 0;
		const full = text.length;
		let t: ReturnType<typeof setInterval> | undefined;
		const start = setTimeout(() => {
			t = setInterval(() => {
				if (++n >= full) {
					clearInterval(t);
					ondone?.();
				}
			}, 1000 / cps);
		}, delay);
		return () => {
			clearTimeout(start);
			clearInterval(t);
		};
	});
</script>

<span class="whitespace-pre-wrap">{text.slice(0, n)}</span>{#if n < text.length || cursor}<span
		class="crt-cursor"
	></span>{/if}

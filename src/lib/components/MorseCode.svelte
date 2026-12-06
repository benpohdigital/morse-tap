<script lang="ts" module>
	export type MorseSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

	// [height = dot width, dash width, gap] in px
	const SIZES: Record<MorseSize, [number, number, number]> = {
		xs: [7, 14, 3],
		sm: [9, 20, 3],
		md: [12, 28, 3],
		lg: [12, 26, 4],
		xl: [20, 44, 7]
	};
</script>

<script lang="ts">
	import { cn } from '#lib/utils.js';

	let {
		code,
		size = 'sm',
		ghostLast = false,
		class: className
	}: { code: string; size?: MorseSize; ghostLast?: boolean; class?: string } = $props();

	let [h, dash, gap] = $derived(SIZES[size]);
</script>

<span
	class={cn('flex items-center justify-center', className)}
	style:gap="{gap}px"
	aria-hidden="true"
>
	{#each code as c, i (i)}
		<i
			class={cn(
				'block shrink-0 bg-copper',
				c === '.' ? 'rounded-full' : 'rounded-[2px]',
				ghostLast && i === code.length - 1 && 'opacity-45'
			)}
			style:height="{h}px"
			style:width="{c === '.' ? h : dash}px"
		></i>
	{/each}
</span>

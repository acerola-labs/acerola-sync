<script module lang="ts">
	import type { MediaType } from '$lib/api/types';

	export type AcerolaTypeTabsProps = {
		data: {
			active: MediaType;
			/** Accessible name of the tab list. */
			label: string;
		};
		events: { onSelect: (type: MediaType) => void };
		ui?: {
			/** Full page: bigger words. */
			large?: boolean;
		};
	};
</script>

<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { slidingIndicator } from '$lib/utils/sliding-indicator.util';

	let { data, events, ui }: AcerolaTypeTabsProps = $props();
</script>

<!--
	The two big words of the title are the type tabs: the active one is solid, with a bar underneath
	that slides on switch; the other is dimmed and lights up on hover, so it reads as clickable.
-->
<div
	class="isolate flex items-baseline gap-4 self-start pb-2.5"
	role="tablist"
	aria-label={data.label}
	use:slidingIndicator={{
		selector: '[aria-selected="true"]',
		indicatorClass: 'top-auto bottom-0 h-1.5 rounded-full bg-primary',
		track: ['x', 'width']
	}}
>
	{#each ['ANIME', 'MANGA'] as const as type (type)}
		<button
			type="button"
			role="tab"
			aria-selected={data.active === type}
			onclick={() => events.onSelect(type)}
			class="cursor-pointer leading-none font-black tracking-tighter transition-colors {ui?.large
				? 'text-6xl'
				: 'text-[44px]'} {data.active === type
				? 'text-foreground'
				: 'text-muted-foreground/40 hover:text-muted-foreground/80'}"
		>
			{type === 'ANIME' ? m['sync.media.type.anime']() : m['sync.media.type.manga']()}
		</button>
	{/each}
</div>

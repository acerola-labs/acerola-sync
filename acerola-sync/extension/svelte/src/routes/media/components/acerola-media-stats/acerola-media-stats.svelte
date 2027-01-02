<script module lang="ts">
	import type { Entry, Media } from '$lib/api/types';

	export type AcerolaMediaStatsProps = {
		data: { media: Media; entry: Entry | null };
	};
</script>

<script lang="ts">
	import AcerolaStatTile from '$lib/components/acerola-stat-tile/acerola-stat-tile.svelte';
	import { m } from '$lib/paraglide/messages';
	import { totalUnits } from '$lib/utils/media.util';
	import { staggerIn } from '$lib/utils/motion.util';
	import { countdown } from '$lib/utils/time.util';

	let { data }: AcerolaMediaStatsProps = $props();

	const media = $derived(data.media);
	const entry = $derived(data.entry);
	const total = $derived(totalUnits(media));
</script>

<div class="grid grid-cols-3 gap-2" use:staggerIn>
	<AcerolaStatTile
		data={{
			label: m['sync.media.average'](),
			value: media.averageScore ?? '—',
			hint: '%'
		}}
		ui={{ tone: 'primary' }}
	/>
	<AcerolaStatTile
		data={{
			label:
				media.mediaType === 'ANIME'
					? m['sync.media.episodes.label']()
					: m['sync.media.chapters.label'](),
			value: total ?? '?'
		}}
		ui={{ tone: 'info' }}
	/>
	{#if media.nextAiringEpisode && countdown(media.nextAiringAt)}
		<AcerolaStatTile
			data={{
				label: m['sync.media.next.label']({ episode: media.nextAiringEpisode }),
				value: countdown(media.nextAiringAt) ?? ''
			}}
			ui={{ tone: 'success' }}
		/>
	{:else}
		<AcerolaStatTile
			data={{ label: m['sync.media.yourScore'](), value: entry?.score || '—' }}
			ui={{ tone: 'success' }}
		/>
	{/if}
</div>

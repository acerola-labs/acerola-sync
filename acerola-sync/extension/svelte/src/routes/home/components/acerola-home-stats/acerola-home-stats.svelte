<script module lang="ts">
	import type { EntryCount, EntryStatus, MediaType } from '$lib/api/types';

	export type AcerolaHomeStatsProps = {
		data: { mediaType: MediaType; counts: EntryCount[] };
	};
</script>

<script lang="ts">
	import AcerolaStatTile from '$lib/components/acerola-stat-tile/acerola-stat-tile.svelte';
	import { m } from '$lib/paraglide/messages';
	import { statusLabel } from '$lib/utils/labels.util';
	import { staggerIn } from '$lib/utils/motion.util';

	let { data }: AcerolaHomeStatsProps = $props();

	const countOf = (status: EntryStatus) =>
		data.counts.find((item) => item.mediaType === data.mediaType && item.status === status)
			?.count ?? 0;
</script>

<div class="grid grid-cols-4 gap-3" use:staggerIn={{ key: data.mediaType }}>
	<AcerolaStatTile
		data={{
			label: statusLabel('CURRENT', data.mediaType),
			value: countOf('CURRENT') + countOf('REPEATING')
		}}
		ui={{ tone: 'primary' }}
	/>
	<AcerolaStatTile
		data={{
			label: statusLabel('COMPLETED', data.mediaType),
			value: countOf('COMPLETED')
		}}
		ui={{ tone: 'success' }}
	/>
	<AcerolaStatTile
		data={{
			label: statusLabel('PLANNING', data.mediaType),
			value: countOf('PLANNING')
		}}
		ui={{ tone: 'info' }}
	/>
	<AcerolaStatTile
		data={{
			label: m['sync.home.onHold'](),
			value: countOf('PAUSED') + countOf('DROPPED')
		}}
		ui={{ tone: 'warning' }}
	/>
</div>

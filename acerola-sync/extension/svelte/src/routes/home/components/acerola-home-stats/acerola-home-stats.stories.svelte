<script lang="ts" module>
	import { defineMeta } from '@storybook/svelte-vite';
	import AcerolaHomeStats from './acerola-home-stats.svelte';

	const { Story } = defineMeta({
		title: 'Sync/Home/AcerolaHomeStats',
		component: AcerolaHomeStats,
		tags: ['autodocs']
	});
</script>

<Story name="Default" asChild>
	<div class="w-[820px]">
		<AcerolaHomeStats
			data={{
				mediaType: 'ANIME',
				counts: [
					{ mediaType: 'ANIME', status: 'CURRENT', count: 12 },
					{ mediaType: 'ANIME', status: 'COMPLETED', count: 340 },
					{ mediaType: 'ANIME', status: 'PLANNING', count: 55 },
					{ mediaType: 'ANIME', status: 'PAUSED', count: 3 }
				]
			}}
		/>
	</div>
</Story>

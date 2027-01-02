<script lang="ts" module>
	import { defineMeta } from '@storybook/svelte-vite';
	import AcerolaActivityHistory from './acerola-activity-history.svelte';

	const { Story } = defineMeta({
		title: 'Sync/Activity/AcerolaActivityHistory',
		component: AcerolaActivityHistory,
		tags: ['autodocs']
	});
</script>

<Story name="Default" asChild>
	<div class="w-[420px]">
		<AcerolaActivityHistory
			data={{
				items: [
					{
						id: 1,
						mediaId: 1,
						title: 'Sousou no Frieren',
						coverUrl: null,
						source: 'MANUAL',
						previous: 2,
						progress: 3,
						url: null,
						mediaType: 'ANIME',
						createdAt: '2026-11-07T12:00:00Z'
					}
				]
			}}
			events={{ onOpen: () => {} }}
		/>
	</div>
</Story>

<script lang="ts" module>
	import { defineMeta } from '@storybook/svelte-vite';
	import AcerolaMediaRelations from './acerola-media-relations.svelte';

	const { Story } = defineMeta({
		title: 'Sync/Media/AcerolaMediaRelations',
		component: AcerolaMediaRelations,
		tags: ['autodocs']
	});
</script>

<Story name="Default" asChild>
	<div class="flex w-[420px] flex-col gap-5">
		<AcerolaMediaRelations
			data={{
				relations: [
					{
						relationType: 'SEQUEL',
						id: 2,
						mediaType: 'ANIME',
						format: 'TV',
						status: null,
						title: 'Sousou no Frieren 2',
						coverUrl: null
					}
				]
			}}
			events={{ onOpen: () => {} }}
		/>
	</div>
</Story>

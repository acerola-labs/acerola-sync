<script lang="ts" module>
	import { defineMeta } from '@storybook/svelte-vite';
	import AcerolaHomeHere from './acerola-home-here.svelte';

	const { Story } = defineMeta({
		title: 'Sync/Home/AcerolaHomeHere',
		component: AcerolaHomeHere,
		tags: ['autodocs']
	});
</script>

<Story name="Default" asChild>
	<div class="w-[420px]">
		<AcerolaHomeHere
			data={{
				site: 'Sakura Mangás',
				here: {
					page: {
						site: 'sakuramangas',
						identifier: 'ruri',
						title: 'RuriDragon',
						progress: null,
						mediaType: 'MANGA',
						url: ''
					},
					resolved: null
				}
			}}
			events={{ onOpen: () => {}, onLink: () => {} }}
		/>
	</div>
</Story>

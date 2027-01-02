<script lang="ts" module>
	import { defineMeta } from '@storybook/svelte-vite';
	import AcerolaMediaWatchLinks from './acerola-media-watch-links.svelte';

	const { Story } = defineMeta({
		title: 'Sync/Media/AcerolaMediaWatchLinks',
		component: AcerolaMediaWatchLinks,
		tags: ['autodocs']
	});
</script>

<Story name="Default" asChild>
	<div class="flex w-[420px] flex-col gap-5">
		<AcerolaMediaWatchLinks
			data={{
				mediaType: 'ANIME',
				links: [
					{
						key: 'continue:crunchyroll',
						kind: 'continue',
						name: 'Crunchyroll',
						url: 'https://www.crunchyroll.com',
						homepage: 'https://www.crunchyroll.com',
						progress: 7
					},
					{
						key: 'search:netflix',
						kind: 'search',
						name: 'Netflix',
						url: 'https://www.netflix.com',
						homepage: 'https://www.netflix.com'
					}
				]
			}}
		/>
	</div>
</Story>

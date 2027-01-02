<script lang="ts" module>
	import { defineMeta } from '@storybook/svelte-vite';
	import { makeMedia } from '../../../../../tests/fixtures/media';
	import AcerolaMediaHero from './acerola-media-hero.svelte';

	const { Story } = defineMeta({
		title: 'Sync/Media/AcerolaMediaHero',
		component: AcerolaMediaHero,
		tags: ['autodocs']
	});
</script>

<Story name="Default" asChild>
	<div class="flex w-[420px] flex-col gap-5">
		<AcerolaMediaHero
			data={{ media: makeMedia({ titleEnglish: 'Frieren: Beyond Journey’s End' }) }}
		/>
	</div>
</Story>

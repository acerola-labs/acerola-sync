<script lang="ts" module>
	import { defineMeta } from '@storybook/svelte-vite';
	import { makeEntry, makeMedia } from '../../../../../tests/fixtures/media';
	import AcerolaMediaStats from './acerola-media-stats.svelte';

	const { Story } = defineMeta({
		title: 'Sync/Media/AcerolaMediaStats',
		component: AcerolaMediaStats,
		tags: ['autodocs']
	});
</script>

<Story name="Default" asChild>
	<div class="flex w-[420px] flex-col gap-5">
		<AcerolaMediaStats data={{ media: makeMedia(), entry: makeEntry({ score: 85 }) }} />
	</div>
</Story>

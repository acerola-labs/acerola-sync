<script lang="ts" module>
	import { defineMeta } from '@storybook/svelte-vite';
	import { makeMedia } from '../../../../../tests/fixtures/media';
	import AcerolaMediaInfo from './acerola-media-info.svelte';

	const { Story } = defineMeta({
		title: 'Sync/Media/AcerolaMediaInfo',
		component: AcerolaMediaInfo,
		tags: ['autodocs']
	});
</script>

<Story name="Default" asChild>
	<div class="flex w-[420px] flex-col gap-5">
		<AcerolaMediaInfo
			data={{ media: makeMedia({ studios: ['Madhouse'], startDate: '2023-09-29' }) }}
		/>
	</div>
</Story>

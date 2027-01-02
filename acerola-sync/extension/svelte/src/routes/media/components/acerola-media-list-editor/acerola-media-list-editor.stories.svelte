<script lang="ts" module>
	import { defineMeta } from '@storybook/svelte-vite';
	import { makeEntry, makeMedia } from '../../../../../tests/fixtures/media';
	import AcerolaMediaListEditor from './acerola-media-list-editor.svelte';

	const { Story } = defineMeta({
		title: 'Sync/Media/AcerolaMediaListEditor',
		component: AcerolaMediaListEditor,
		tags: ['autodocs']
	});
</script>

<Story name="Default" asChild>
	<div class="flex w-[420px] flex-col gap-5">
		<AcerolaMediaListEditor
			data={{
				media: makeMedia(),
				entry: makeEntry(),
				status: 'CURRENT',
				progress: 3,
				score: 80,
				changed: true
			}}
			events={{
				onStatusChange: () => {},
				onProgressChange: () => {},
				onScoreChange: () => {},
				onSave: () => {},
				onRemove: () => {}
			}}
		/>
	</div>
</Story>

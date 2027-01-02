<script lang="ts" module>
	import { defineMeta } from '@storybook/svelte-vite';
	import AcerolaTypeTabs from './acerola-type-tabs.svelte';

	const { Story } = defineMeta({
		title: 'Sync/AcerolaTypeTabs',
		component: AcerolaTypeTabs,
		tags: ['autodocs']
	});
</script>

<Story name="Default" asChild>
	<div class="w-[420px]">
		<AcerolaTypeTabs
			data={{ active: 'ANIME', label: 'Tipo' }}
			events={{ onSelect: () => {} }}
		/>
	</div>
</Story>

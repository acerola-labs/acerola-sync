<script lang="ts" module>
	import { defineMeta } from '@storybook/svelte-vite';
	import AcerolaSettingsBuiltInSites from './acerola-settings-built-in-sites.svelte';

	const { Story } = defineMeta({
		title: 'Sync/Settings/AcerolaSettingsBuiltInSites',
		component: AcerolaSettingsBuiltInSites,
		tags: ['autodocs']
	});
</script>

<Story name="Default" asChild>
	<div class="w-[420px]">
		<AcerolaSettingsBuiltInSites
			data={{ disabledSites: [], mangaDelay: 10 }}
			events={{ onToggle: () => {}, onStepDelay: () => {} }}
		/>
	</div>
</Story>

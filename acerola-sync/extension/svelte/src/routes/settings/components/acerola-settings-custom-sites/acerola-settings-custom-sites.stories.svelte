<script lang="ts" module>
	import { defineMeta } from '@storybook/svelte-vite';
	import AcerolaSettingsCustomSites from './acerola-settings-custom-sites.svelte';

	const { Story } = defineMeta({
		title: 'Sync/Settings/AcerolaSettingsCustomSites',
		component: AcerolaSettingsCustomSites,
		tags: ['autodocs']
	});
</script>

<Story name="Default" asChild>
	<div class="w-[420px]">
		<AcerolaSettingsCustomSites
			data={{
				missingPermission: ['1'],
				sites: [
					{
						id: '1',
						name: 'AnimeFire',
						mediaType: 'ANIME',
						matchPattern: 'https://animefire.one/*',
						urlPattern: '/(?<id>\\w+)/(?<progress>\\d+)',
						titleSelector: 'h1',
						enabled: true,
						searchUrl: null
					}
				]
			}}
			events={{
				onAdd: () => {},
				onGrant: () => {},
				onToggle: () => {},
				onEdit: () => {},
				onDelete: () => {}
			}}
		/>
	</div>
</Story>

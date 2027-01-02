<script lang="ts" module>
	import { defineMeta } from '@storybook/svelte-vite';
	import type { CustomSiteInput } from '$lib/api/types';
	import AcerolaSettingsSiteAdvanced from './acerola-settings-site-advanced.svelte';

	const { Story } = defineMeta({
		title: 'Sync/Settings/AcerolaSettingsSiteAdvanced',
		component: AcerolaSettingsSiteAdvanced,
		tags: ['autodocs']
	});

	let draft = $state<CustomSiteInput>({
		name: 'Leitor',
		mediaType: 'MANGA',
		matchPattern: 'https://leitor.test/*',
		urlPattern: '/obra/(?<id>[^/]+)/cap-(?<progress>\\d+)',
		titleSelector: '',
		enabled: true,
		searchUrl: '',
		progressSource: 'title',
		progressSelector: '',
		progressPattern: ''
	});
</script>

<Story name="Default" asChild>
	<div class="w-[420px]">
		<AcerolaSettingsSiteAdvanced
			bind:state={draft}
			data={{ testResult: null }}
			events={{ onSourceChange: () => {}, onTest: () => {}, onUseSuggestion: () => {} }}
		/>
	</div>
</Story>

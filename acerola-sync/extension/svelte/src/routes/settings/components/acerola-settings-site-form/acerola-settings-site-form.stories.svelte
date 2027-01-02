<script lang="ts" module>
	import { defineMeta } from '@storybook/svelte-vite';
	import type { CustomSiteInput } from '$lib/api/types';
	import AcerolaSettingsSiteForm from './acerola-settings-site-form.svelte';

	const { Story } = defineMeta({
		title: 'Sync/Settings/AcerolaSettingsSiteForm',
		component: AcerolaSettingsSiteForm,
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
		progressSource: 'url',
		progressSelector: '',
		progressPattern: ''
	});
</script>

<Story name="Default" asChild>
	<div class="w-[420px]">
		<AcerolaSettingsSiteForm
			bind:state={draft}
			data={{ sampleUrl: 'https://leitor.test/obra/csm/cap-12' }}
			events={{ onSampleUrlChange: () => {} }}
		/>
	</div>
</Story>

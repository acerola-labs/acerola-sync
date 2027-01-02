<script lang="ts" module>
	import { defineMeta } from '@storybook/svelte-vite';
	import AcerolaSettingsProfileCard from './acerola-settings-profile-card.svelte';

	const { Story } = defineMeta({
		title: 'Sync/Settings/AcerolaSettingsProfileCard',
		component: AcerolaSettingsProfileCard,
		tags: ['autodocs']
	});
</script>

<Story name="Default" asChild>
	<div class="w-[420px]">
		<AcerolaSettingsProfileCard
			data={{
				user: { id: 1, name: 'Acerola', avatarUrl: null, siteUrl: null },
				serverUrl: 'https://sync.example.com'
			}}
			events={{ onLogout: () => {} }}
		/>
	</div>
</Story>

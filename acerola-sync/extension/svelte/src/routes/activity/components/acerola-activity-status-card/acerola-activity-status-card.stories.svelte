<script lang="ts" module>
	import { defineMeta } from '@storybook/svelte-vite';
	import AcerolaActivityStatusCard from './acerola-activity-status-card.svelte';

	const { Story } = defineMeta({
		title: 'Sync/Activity/AcerolaActivityStatusCard',
		component: AcerolaActivityStatusCard,
		tags: ['autodocs']
	});
</script>

<Story name="Default" asChild>
	<div class="w-[420px]">
		<AcerolaActivityStatusCard
			data={{
				running: false,
				run: {
					id: 3,
					trigger: 'MANUAL',
					status: 'SUCCESS',
					mode: 'INCREMENTAL',
					startedAt: '2026-11-07T12:00:00Z',
					finishedAt: '2026-11-07T12:01:00Z',
					entriesPulled: 2,
					entriesPushed: 1,
					entriesRemoved: 0,
					anilistRequests: 4,
					error: null
				}
			}}
			events={{ onSync: () => {} }}
		/>
	</div>
</Story>

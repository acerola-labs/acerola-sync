<script lang="ts" module>
	import { defineMeta } from '@storybook/svelte-vite';
	import AcerolaActivityRuns from './acerola-activity-runs.svelte';

	const { Story } = defineMeta({
		title: 'Sync/Activity/AcerolaActivityRuns',
		component: AcerolaActivityRuns,
		tags: ['autodocs']
	});
</script>

<Story name="Default" asChild>
	<div class="w-[420px]">
		<AcerolaActivityRuns
			data={{
				activeId: 3,
				runs: [
					{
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
				]
			}}
			events={{ onSelect: () => {} }}
		/>
	</div>
</Story>

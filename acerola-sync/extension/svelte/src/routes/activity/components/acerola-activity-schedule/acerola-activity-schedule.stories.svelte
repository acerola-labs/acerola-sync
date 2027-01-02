<script lang="ts" module>
	import { defineMeta } from '@storybook/svelte-vite';
	import AcerolaActivitySchedule from './acerola-activity-schedule.svelte';

	const { Story } = defineMeta({
		title: 'Sync/Activity/AcerolaActivitySchedule',
		component: AcerolaActivitySchedule,
		tags: ['autodocs']
	});
</script>

<Story name="Default" asChild>
	<div class="w-[420px]">
		<AcerolaActivitySchedule
			data={{ enabled: true, times: ['08:00', '20:30'], newTime: '09:00' }}
			events={{
				onToggle: () => {},
				onRemove: () => {},
				onNewTimeChange: () => {},
				onAdd: () => {},
				onSave: () => {}
			}}
		/>
	</div>
</Story>

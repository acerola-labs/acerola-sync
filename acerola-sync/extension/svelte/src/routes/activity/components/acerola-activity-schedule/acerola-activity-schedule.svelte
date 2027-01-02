<script module lang="ts">
	export type AcerolaActivityScheduleProps = {
		data: {
			enabled: boolean;
			/** Times in Brasília (`HH:MM`), already sorted. */
			times: string[];
			/** Time in the picker, not added yet. */
			newTime: string;
		};
		events: {
			onToggle: (enabled: boolean) => void;
			onRemove: (time: string) => void;
			onNewTimeChange: (time: string) => void;
			onAdd: () => void;
			onSave: () => void;
		};
	};
</script>

<script lang="ts">
	import AcerolaSection from '$lib/components/acerola-section/acerola-section.svelte';
	import AcerolaSwitch from '$lib/components/acerola-switch/acerola-switch.svelte';
	import AcerolaTimePicker from '$lib/components/acerola-time-picker/acerola-time-picker.svelte';
	import { m } from '$lib/paraglide/messages';
	import { staggerIn } from '$lib/utils/motion.util';
	import { saoPauloToUtc, shortUtc } from '$lib/utils/time.util';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import XIcon from '@lucide/svelte/icons/x';

	let { data, events }: AcerolaActivityScheduleProps = $props();
</script>

<AcerolaSection
	data={{
		title: m['sync.activity.schedule.label'](),
		hint: m['sync.activity.schedule.hint']()
	}}
>
	{#snippet actions()}
		<AcerolaSwitch
			state={{ checked: data.enabled }}
			events={{ onCheckedChange: events.onToggle }}
		/>
	{/snippet}
	<div class="flex flex-col gap-3 rounded-card bg-card p-4">
		<div class="flex flex-wrap gap-2" use:staggerIn={{ key: data.times.length }}>
			{#each data.times as time (time)}
				<span class="flex items-center gap-2 rounded-full bg-surface py-1.5 pr-1.5 pl-3.5">
					<span class="text-lg leading-none font-black tabular-nums">{time}</span>
					<span class="text-[10px] font-bold text-muted-foreground">
						{shortUtc(saoPauloToUtc(time) ?? '')} UTC
					</span>
					<button
						type="button"
						class="flex size-6 cursor-pointer items-center justify-center rounded-full bg-background text-muted-foreground hover:text-destructive"
						aria-label={m['sync.common.remove']()}
						onclick={() => events.onRemove(time)}
					>
						<XIcon size={12} />
					</button>
				</span>
			{:else}
				<span class="text-xs text-muted-foreground">
					{m['sync.activity.noTimes']()}
				</span>
			{/each}
		</div>
		<div class="flex items-center gap-2">
			<AcerolaTimePicker
				data={{ value: data.newTime, label: m['sync.activity.newTime']() }}
				events={{
					onChange: events.onNewTimeChange
				}}
			/>
			<button
				type="button"
				class="flex size-10 cursor-pointer items-center justify-center rounded-full bg-surface"
				aria-label={m['sync.activity.addTime']()}
				onclick={events.onAdd}
			>
				<PlusIcon size={16} />
			</button>
			<button
				type="button"
				class="ml-auto h-10 cursor-pointer rounded-full bg-primary px-5 text-sm font-black text-primary-foreground"
				onclick={events.onSave}
			>
				{m['sync.common.save']()}
			</button>
		</div>
	</div>
</AcerolaSection>

<script module lang="ts">
	import type { Entry, EntryStatus, Media } from '$lib/api/types';

	export type AcerolaMediaListEditorProps = {
		data: {
			media: Media;
			/** What is saved; `null` while it is not on the list. */
			entry: Entry | null;
			/** The draft being edited. */
			status: EntryStatus;
			progress: number;
			score: number;
			/** The draft differs from what is saved: enables Save. */
			changed: boolean;
		};
		events: {
			onStatusChange: (status: EntryStatus) => void;
			onProgressChange: (progress: number) => void;
			onScoreChange: (score: number) => void;
			onSave: () => void;
			onRemove: () => void;
		};
		ui?: { saving?: boolean };
	};
</script>

<script lang="ts">
	import { ENTRY_STATUSES } from '$lib/api/types';
	import AcerolaChipTabs from '$lib/components/acerola-chip-tabs/acerola-chip-tabs.svelte';
	import AcerolaProgressStepper from '$lib/components/acerola-progress-stepper/acerola-progress-stepper.svelte';
	import { m } from '$lib/paraglide/messages';
	import { statusLabel } from '$lib/utils/labels.util';
	import { airedCount, totalUnits } from '$lib/utils/media.util';
	import CloudOffIcon from '@lucide/svelte/icons/cloud-off';

	let { data, events, ui }: AcerolaMediaListEditorProps = $props();

	const media = $derived(data.media);
	const entry = $derived(data.entry);
	const total = $derived(totalUnits(media));
	const aired = $derived(airedCount(media));
	const statusTabs = $derived(
		ENTRY_STATUSES.map((id) => ({ id, label: statusLabel(id, media.mediaType) }))
	);
</script>

<section class="flex flex-col gap-3 rounded-card bg-card p-4">
	<div class="flex items-center justify-between">
		<h2 class="text-lg font-black tracking-tight">{m['sync.media.yourList']()}</h2>
		{#if entry?.dirty}
			<span
				class="flex items-center gap-1 rounded-full bg-warning-soft px-2.5 py-1 text-[11px] font-bold text-warning"
				title={entry.lastPushError ?? ''}
			>
				<CloudOffIcon size={12} />
				{m['sync.card.pending']()}
			</span>
		{/if}
	</div>

	<AcerolaChipTabs
		data={{ items: statusTabs, active: data.status }}
		events={{ onSelect: (id) => events.onStatusChange(id as EntryStatus) }}
		ui={{ size: 'sm', label: m['sync.media.status']() }}
	/>

	<AcerolaProgressStepper
		data={{
			value: data.progress,
			max: total,
			caption: total
				? aired
					? m['sync.media.ofTotalAired']({ total, aired })
					: m['sync.media.ofTotal']({ total })
				: media.mediaType === 'ANIME'
					? m['sync.media.episodes.label']()
					: m['sync.media.chapters.label']()
		}}
		events={{ onChange: events.onProgressChange }}
	/>

	<label class="flex items-center justify-between gap-3 rounded-tile bg-surface px-4 py-2.5">
		<span class="text-sm font-bold">{m['sync.media.score.label']()}</span>
		<input
			type="range"
			min="0"
			max="100"
			step="5"
			bind:value={() => data.score, (score) => events.onScoreChange(score)}
			class="flex-1 accent-primary"
			aria-label={m['sync.media.score.label']()}
		/>
		<span class="w-8 text-right text-sm font-black tabular-nums">{data.score}</span>
	</label>

	<button
		type="button"
		class="h-12 cursor-pointer rounded-full bg-primary text-sm font-black text-primary-foreground transition-transform hover:scale-[1.01] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
		disabled={ui?.saving || !data.changed}
		onclick={events.onSave}
	>
		{entry ? m['sync.media.save']() : m['sync.media.add']()}
	</button>
	{#if entry}
		<button
			type="button"
			class="cursor-pointer text-xs font-bold text-destructive hover:underline"
			onclick={events.onRemove}
		>
			{m['sync.media.remove.label']()}
		</button>
	{/if}
</section>

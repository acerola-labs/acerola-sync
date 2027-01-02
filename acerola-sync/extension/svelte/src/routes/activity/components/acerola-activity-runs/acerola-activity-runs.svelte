<script module lang="ts">
	import type { SyncRun } from '$lib/api/types';

	export type AcerolaActivityRunsProps = {
		data: {
			runs: SyncRun[];
			/** The sync whose logs are open. */
			activeId?: number;
		};
		events: { onSelect: (run: SyncRun) => void };
	};
</script>

<script lang="ts">
	import AcerolaSection from '$lib/components/acerola-section/acerola-section.svelte';
	import { m } from '$lib/paraglide/messages';
	import { syncModeLabel } from '$lib/utils/labels.util';
	import { staggerIn } from '$lib/utils/motion.util';
	import { formatDateTime } from '$lib/utils/time.util';

	let { data, events }: AcerolaActivityRunsProps = $props();
</script>

<AcerolaSection data={{ title: m['sync.activity.previous']() }}>
	<ul class="flex flex-col gap-1.5" use:staggerIn>
		{#each data.runs as run (run.id)}
			<li>
				<button
					type="button"
					class="flex w-full cursor-pointer items-center gap-3 rounded-inner px-3 py-2.5 text-left transition-colors hover:bg-surface {data.activeId ===
					run.id
						? 'bg-surface'
						: ''}"
					onclick={() => events.onSelect(run)}
				>
					<span
						class="size-2.5 flex-none rounded-full {run.status === 'FAILED'
							? 'bg-destructive'
							: run.status === 'RUNNING'
								? 'bg-primary'
								: 'bg-success'}"
					></span>
					<span class="flex-1 text-sm font-bold">{syncModeLabel(run.mode)}</span>
					<span class="text-xs text-muted-foreground">
						{formatDateTime(run.startedAt)}
					</span>
				</button>
			</li>
		{/each}
	</ul>
</AcerolaSection>

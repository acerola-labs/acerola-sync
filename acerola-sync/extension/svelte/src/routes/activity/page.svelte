<script lang="ts">
	import type { HistoryItem, SyncStatus } from '$lib/api/types';
	import AcerolaChipTabs from '$lib/components/acerola-chip-tabs/acerola-chip-tabs.svelte';
	import AcerolaLogConsole from '$lib/components/acerola-log-console/acerola-log-console.svelte';
	import AcerolaSection from '$lib/components/acerola-section/acerola-section.svelte';
	import AcerolaStatTile from '$lib/components/acerola-stat-tile/acerola-stat-tile.svelte';
	import { m } from '$lib/paraglide/messages';
	import { app } from '$lib/state/app.svelte';
	import { createSyncRunWatcher } from '$lib/state/sync-run.svelte';
	import { saoPauloToUtc, utcToSaoPaulo } from '$lib/utils/time.util';
	import { onDestroy, onMount } from 'svelte';
	import { toast } from 'svelte-sonner';
	import AcerolaActivityHistory from './components/acerola-activity-history/acerola-activity-history.svelte';
	import AcerolaActivityRuns from './components/acerola-activity-runs/acerola-activity-runs.svelte';
	import AcerolaActivitySchedule from './components/acerola-activity-schedule/acerola-activity-schedule.svelte';
	import AcerolaActivityStatusCard from './components/acerola-activity-status-card/acerola-activity-status-card.svelte';

	let tab = $state<'sync' | 'history'>('sync');
	let status = $state<SyncStatus | null>(null);
	let history = $state<HistoryItem[]>([]);
	let scheduleEnabled = $state(false);
	/** Times in Brasília, as the user types them. The server receives UTC. */
	let scheduleTimes = $state<string[]>([]);
	let newTime = $state('09:00');
	/** Picked a time in the picker and has not pressed "+" yet: Save takes it along. */
	let newTimeTouched = $state(false);
	let fullEvery = $state(24);

	const FULL_INTERVALS = [
		{ id: '0', label: m['sync.activity.full.manual'] },
		{ id: '6', label: m['sync.activity.full.everySixHours'] },
		{ id: '24', label: m['sync.activity.full.daily'] },
		{ id: '72', label: m['sync.activity.full.everyThreeDays'] },
		{ id: '168', label: m['sync.activity.full.weekly'] }
	];

	async function saveFullInterval(id: string) {
		const previous = fullEvery;
		fullEvery = Number(id);
		try {
			await app.api?.saveFullSyncInterval(fullEvery);
			toast.success(m['sync.activity.full.saved']());
		} catch (error) {
			fullEvery = previous;
			await app.handleError(error);
		}
	}

	const watcher = createSyncRunWatcher(
		() => app.api,
		() => void loadStatus()
	);
	const page = $derived(app.mode === 'page');
	const current = $derived(watcher.run ?? status?.runs[0] ?? null);
	const running = $derived(watcher.running || !!status?.running);

	async function loadStatus() {
		try {
			status = (await app.api?.syncStatus()) ?? null;
			if (!status) return;
			scheduleEnabled = status.settings.scheduleEnabled;
			fullEvery = status.settings.fullSyncEveryHours ?? 24;
			scheduleTimes = status.settings.scheduleTimes
				.map((time) => utcToSaoPaulo(time))
				.filter((time): time is string => !!time);
			// Opens the logs of the last sync (and follows them, if it is still running).
			if (!watcher.run && status.runs[0]) watcher.watch(status.runs[0]);
		} catch (error) {
			await app.failScreen(error);
		}
	}

	async function loadHistory() {
		try {
			history = (await app.api?.history(100)) ?? [];
		} catch (error) {
			await app.handleError(error);
		}
	}

	async function startSync(full: boolean) {
		try {
			await watcher.start(full);
		} catch (error) {
			await app.handleError(error);
		}
	}

	function addTime() {
		if (!saoPauloToUtc(newTime)) {
			toast.error(m['sync.activity.invalidTime']());
			return;
		}
		if (!scheduleTimes.includes(newTime)) scheduleTimes = [...scheduleTimes, newTime].sort();
		newTimeTouched = false;
	}

	async function saveSchedule() {
		if (!app.api) return;
		if (newTimeTouched) addTime();
		// A schedule turned on with no time never runs: that is how it stayed "on" with no sync.
		if (scheduleEnabled && scheduleTimes.length === 0) {
			toast.error(m['sync.activity.schedule.needsTime']());
			return;
		}
		try {
			const utc = scheduleTimes
				.map((time) => saoPauloToUtc(time))
				.filter((t): t is string => !!t);
			await app.api.saveSchedule(scheduleEnabled, utc);
			toast.success(m['sync.activity.schedule.saved']());
		} catch (error) {
			await app.handleError(error);
		}
	}

	onMount(() => {
		void loadStatus();
		void loadHistory();
	});
	onDestroy(() => watcher.stop());
</script>

<div class="flex flex-col gap-5 pb-4">
	<header>
		<p class="text-xs font-semibold text-muted-foreground">{m['sync.activity.eyebrow']()}</p>
		<h1 class="leading-none font-black tracking-tighter {page ? 'text-6xl' : 'text-[44px]'}">
			{m['sync.activity.title']()}
		</h1>
	</header>

	<AcerolaChipTabs
		data={{
			items: [
				{ id: 'sync', label: m['sync.activity.tab.sync']() },
				{
					id: 'history',
					label: m['sync.activity.tab.history'](),
					count: history.length || null
				}
			],
			active: tab
		}}
		events={{ onSelect: (id) => (tab = id as 'sync' | 'history') }}
	/>

	{#if tab === 'sync'}
		<AcerolaActivityStatusCard
			data={{ run: current, running }}
			events={{ onSync: startSync }}
		/>

		<AcerolaSection
			data={{ title: m['sync.activity.logs.label'](), hint: m['sync.activity.logs.hint']() }}
		>
			<AcerolaLogConsole
				data={{
					logs: watcher.logs,
					running: watcher.running,
					empty: m['sync.activity.noLogs']()
				}}
			/>
		</AcerolaSection>

		{#if status?.pendingEntries}
			<AcerolaStatTile
				data={{
					label: m['sync.activity.pending.label'](),
					value: status.pendingEntries,
					hint: m['sync.activity.pending.hint']()
				}}
				ui={{ tone: 'warning' }}
			/>
		{/if}

		<AcerolaActivitySchedule
			data={{ enabled: scheduleEnabled, times: scheduleTimes, newTime }}
			events={{
				onToggle: (enabled) => (scheduleEnabled = enabled),
				onRemove: (time) => (scheduleTimes = scheduleTimes.filter((item) => item !== time)),
				onNewTimeChange: (time) => {
					newTime = time;
					newTimeTouched = true;
				},
				onAdd: addTime,
				onSave: saveSchedule
			}}
		/>

		<AcerolaSection
			data={{
				title: m['sync.activity.full.interval'](),
				hint: m['sync.activity.full.intervalHint']()
			}}
		>
			<AcerolaChipTabs
				data={{
					items: FULL_INTERVALS.map((item) => ({ id: item.id, label: item.label() })),
					active: String(fullEvery)
				}}
				events={{ onSelect: saveFullInterval }}
				ui={{ size: 'sm', label: m['sync.activity.full.interval']() }}
			/>
		</AcerolaSection>

		{#if status && status.runs.length > 1}
			<AcerolaActivityRuns
				data={{ runs: status.runs, activeId: watcher.run?.id }}
				events={{ onSelect: (run) => watcher.watch(run) }}
			/>
		{/if}
	{:else}
		<AcerolaActivityHistory
			data={{ items: history }}
			events={{ onOpen: (mediaId) => app.push({ name: 'media', mediaId }) }}
		/>
	{/if}
</div>

<script lang="ts">
	import type { CustomSite, CustomSiteInput } from '$lib/api/types';
	import AcerolaChipTabs from '$lib/components/acerola-chip-tabs/acerola-chip-tabs.svelte';
	import AcerolaSheetDialog from '$lib/components/acerola-sheet-dialog/acerola-sheet-dialog.svelte';
	import AcerolaSection from '$lib/components/acerola-section/acerola-section.svelte';
	import { STORAGE_KEYS } from '$lib/constants/storage-keys';
	import { useTheme, type ThemeModeOption } from '$lib/hooks/theme/use-theme.svelte';
	import { sendMessage } from '$lib/messaging';
	import { m } from '$lib/paraglide/messages';
	import { app } from '$lib/state/app.svelte';
	import { originPattern } from '$lib/tracking/match-pattern';
	import { testSiteOnTab, type SiteTestResult } from '$lib/services/site-test.service';
	import type { ProgressSuggestion } from '$lib/tracking/progress-source';
	import { readsProgressFromPage } from '$lib/tracking/sites/custom';
	import ExpandIcon from '@lucide/svelte/icons/expand';
	import SlidersHorizontalIcon from '@lucide/svelte/icons/sliders-horizontal';
	import { onMount } from 'svelte';
	import { toast } from 'svelte-sonner';
	import { browser } from 'wxt/browser';
	import { storage } from 'wxt/utils/storage';
	import AcerolaSettingsBuiltInSites from './components/acerola-settings-built-in-sites/acerola-settings-built-in-sites.svelte';
	import AcerolaSettingsCustomSites from './components/acerola-settings-custom-sites/acerola-settings-custom-sites.svelte';
	import AcerolaSettingsProfileCard from './components/acerola-settings-profile-card/acerola-settings-profile-card.svelte';
	import AcerolaSettingsSiteAdvanced from './components/acerola-settings-site-advanced/acerola-settings-site-advanced.svelte';
	import AcerolaSettingsSiteForm from './components/acerola-settings-site-form/acerola-settings-site-form.svelte';

	const theme = useTheme();
	const page = $derived(app.mode === 'page');

	let disabledSites = $state<string[]>([]);
	let mangaDelay = $state(10);
	let customSites = $state<CustomSite[]>([]);
	let dialog = $state({ open: false });

	const emptyDraft = (): CustomSiteInput => ({
		name: '',
		mediaType: 'MANGA',
		matchPattern: '',
		urlPattern: '',
		titleSelector: '',
		enabled: true,
		searchUrl: '',
		progressSource: 'url',
		progressSelector: '',
		progressPattern: ''
	});
	let draft = $state<CustomSiteInput>(emptyDraft());
	/** Site being edited; `null` = new site. */
	let editing = $state<CustomSite | null>(null);
	let sampleUrl = $state('');
	/** Advanced mode: the dialog grows (only on the full page) and shows the number source. */
	let advanced = $state(false);
	let testing = $state(false);
	let testResult = $state<SiteTestResult | null>(null);
	const fromPage = $derived(readsProgressFromPage(draft));
	const canSave = $derived(
		!!draft.name.trim() &&
			!!draft.matchPattern.trim() &&
			!!draft.urlPattern.trim() &&
			(draft.progressSource !== 'selector' || !!draft.progressSelector?.trim())
	);

	/** Sites turned on without the domain permission: the script does not run there until granted. */
	let missingPermission = $state<string[]>([]);

	async function checkPermissions() {
		const missing: string[] = [];
		for (const site of customSites) {
			const origin = originPattern(site.matchPattern);
			if (!site.enabled || !origin) continue;
			try {
				if (!(await browser.permissions.contains({ origins: [origin] })))
					missing.push(site.id);
			} catch {
				// Browser without the API: no way to know, no warning.
			}
		}
		missingPermission = missing;
	}

	async function grantSite(site: CustomSite) {
		const granted = requestOrigin(site.matchPattern);
		if (!(await granted)) {
			toast.error(m['sync.settings.custom.permissionDenied']());
			return;
		}
		await refreshScripts();
		toast.success(m['sync.settings.custom.granted']());
	}

	async function loadCustomSites() {
		try {
			customSites = (await app.api?.customSites()) ?? [];
			void checkPermissions();
			await storage.setItem(STORAGE_KEYS.customSites, $state.snapshot(customSites));
		} catch (error) {
			await app.handleError(error);
		}
	}

	onMount(async () => {
		disabledSites = (await storage.getItem<string[]>(STORAGE_KEYS.disabledSites)) ?? [];
		mangaDelay = (await storage.getItem<number>(STORAGE_KEYS.mangaDelaySeconds)) ?? 10;
		await loadCustomSites();
		if (page && new URLSearchParams(location.search).has('site')) await resumeFromPopup();
	});

	type PendingSiteDraft = { draft: CustomSiteInput; editingId: string | null };

	/** The popup asked for advanced mode: reopen the same draft here, already with the large dialog. */
	async function resumeFromPopup() {
		const pending = await storage.getItem<PendingSiteDraft>(STORAGE_KEYS.pendingSiteDraft);
		await storage.removeItem(STORAGE_KEYS.pendingSiteDraft);
		const site = customSites.find((site) => site.id === pending?.editingId) ?? null;
		if (site) openEdit(site);
		else openNew();
		if (pending) draft = { ...emptyDraft(), ...pending.draft };
		advanced = true;
	}

	/** It does not fit in the popup: carry the draft to the full page, which opens in advanced mode. */
	async function openAdvanced() {
		if (page) {
			advanced = !advanced;
			return;
		}
		const pending: PendingSiteDraft = {
			draft: $state.snapshot(draft),
			editingId: editing?.id ?? null
		};
		await storage.setItem(STORAGE_KEYS.pendingSiteDraft, pending);
		await app.openFullPage(`?site=${editing?.id ?? 'new'}`);
	}

	async function testOnTab() {
		// Requested on click, before any await: without the permission the tab cannot be read.
		const granted = requestOrigin(draft.matchPattern);
		testing = true;
		testResult = null;
		try {
			if (!(await granted)) {
				toast.error(m['sync.settings.custom.permissionDenied']());
				return;
			}
			testResult = await testSiteOnTab($state.snapshot(draft));
		} finally {
			testing = false;
		}
	}

	function useSuggestion(suggestion: ProgressSuggestion) {
		draft.progressSource = suggestion.source;
		draft.progressSelector = suggestion.selector ?? '';
		draft.progressPattern = suggestion.pattern;
		void testOnTab();
	}

	async function toggleSite(id: string, enabled: boolean) {
		disabledSites = enabled
			? disabledSites.filter((site) => site !== id)
			: [...disabledSites, id];
		await storage.setItem(STORAGE_KEYS.disabledSites, $state.snapshot(disabledSites));
	}

	async function stepDelay(delta: number) {
		mangaDelay = Math.min(120, Math.max(0, mangaDelay + delta));
		await storage.setItem(STORAGE_KEYS.mangaDelaySeconds, mangaDelay);
	}

	/** Requests the domain permission: it must happen on click, before any `await`. */
	function requestOrigin(matchPattern: string) {
		const origin = originPattern(matchPattern);
		return origin ? browser.permissions.request({ origins: [origin] }) : Promise.resolve(false);
	}

	async function refreshScripts() {
		await loadCustomSites();
		await sendMessage({ type: 'custom-sites:refresh' });
	}

	function openNew() {
		editing = null;
		draft = emptyDraft();
		sampleUrl = '';
		advanced = false;
		testResult = null;
		dialog = { open: true };
	}

	function openEdit(site: CustomSite) {
		editing = site;
		const { id: _id, ...input } = site;
		draft = {
			...input,
			titleSelector: site.titleSelector ?? '',
			searchUrl: site.searchUrl ?? '',
			progressSource: site.progressSource ?? 'url',
			progressSelector: site.progressSelector ?? '',
			progressPattern: site.progressPattern ?? ''
		};
		sampleUrl = '';
		testResult = null;
		// A site with the number on the page is only edited in advanced mode (in the popup, on the full page).
		advanced = readsProgressFromPage(site);
		if (advanced && !page) {
			void openAdvanced();
			return;
		}
		dialog = { open: true };
	}

	async function saveSite() {
		if (!app.api) return;
		const current = editing;
		// On = needs the domain permission. If already granted, the browser answers right away
		// without asking; if not (site added outside the screen), this is where it is requested.
		const granted = draft.enabled ? requestOrigin(draft.matchPattern) : Promise.resolve(true);
		try {
			if (!(await granted)) {
				toast.error(m['sync.settings.custom.permissionDenied']());
				return;
			}
			const input = {
				...$state.snapshot(draft),
				titleSelector: draft.titleSelector?.trim() || null,
				searchUrl: draft.searchUrl?.trim() || null,
				progressSelector: draft.progressSelector?.trim() || null,
				progressPattern: draft.progressPattern?.trim() || null
			};
			if (current) await app.api.updateCustomSite(current.id, input);
			else await app.api.createCustomSite(input);
			editing = null;
			draft = emptyDraft();
			sampleUrl = '';
			dialog = { open: false };
			await refreshScripts();
			toast.success(
				current ? m['sync.settings.custom.updated']() : m['sync.settings.custom.saved']()
			);
		} catch (error) {
			await app.handleError(error);
		}
	}

	async function toggleCustomSite(site: CustomSite, enabled: boolean) {
		if (!app.api) return;
		const granted = enabled ? requestOrigin(site.matchPattern) : Promise.resolve(true);
		try {
			if (!(await granted)) return;
			const { id, ...input } = site;
			await app.api.updateCustomSite(id, { ...input, enabled });
			await refreshScripts();
		} catch (error) {
			await app.handleError(error);
		}
	}

	async function deleteCustomSite(site: CustomSite) {
		if (!app.api) return;
		try {
			await app.api.deleteCustomSite(site.id);
			await refreshScripts();
		} catch (error) {
			await app.handleError(error);
		}
	}
</script>

<div class="flex flex-col gap-6 pb-4">
	<header>
		<p class="text-xs font-semibold text-muted-foreground">{m['sync.settings.eyebrow']()}</p>
		<h1 class="leading-none font-black tracking-tighter {page ? 'text-6xl' : 'text-[44px]'}">
			{m['sync.settings.title']()}
		</h1>
	</header>

	<AcerolaSettingsProfileCard
		data={{ user: app.session?.user, serverUrl: app.serverUrl }}
		events={{ onLogout: () => app.logout() }}
	/>

	<AcerolaSection data={{ title: m['sync.settings.appearance']() }}>
		<AcerolaChipTabs
			data={{
				items: [
					{ id: 'light', label: m['sync.settings.light']() },
					{ id: 'dark', label: m['sync.settings.dark']() },
					{ id: 'system', label: m['sync.settings.system']() }
				],
				active: theme.mode
			}}
			events={{ onSelect: (id) => theme.setMode(id as ThemeModeOption) }}
		/>
	</AcerolaSection>

	<AcerolaSettingsBuiltInSites
		data={{ disabledSites, mangaDelay }}
		events={{ onToggle: toggleSite, onStepDelay: stepDelay }}
	/>

	<AcerolaSettingsCustomSites
		data={{ sites: customSites, missingPermission }}
		events={{
			onAdd: openNew,
			onGrant: grantSite,
			onToggle: toggleCustomSite,
			onEdit: openEdit,
			onDelete: deleteCustomSite
		}}
	/>

	{#if !page}
		<button
			type="button"
			class="flex h-12 cursor-pointer items-center justify-center gap-2 rounded-full bg-surface text-sm font-bold"
			onclick={() => app.openFullPage()}
		>
			<ExpandIcon size={16} />
			{m['sync.settings.openPage']()}
		</button>
	{/if}
</div>

<AcerolaSheetDialog
	bind:state={dialog}
	data={{
		title: editing
			? m['sync.settings.custom.edit.title']()
			: m['sync.settings.custom.dialog.title'](),
		description: fromPage
			? m['sync.settings.custom.help.page']()
			: m['sync.settings.custom.help.label'](),
		closeLabel: m['sync.tracking.close']()
	}}
	ui={{ class: advanced && page ? 'max-w-4xl' : undefined }}
>
	<div class="grid gap-x-6 gap-y-2.5 {advanced && page ? 'md:grid-cols-2' : ''}">
		<AcerolaSettingsSiteForm
			bind:state={draft}
			data={{ sampleUrl }}
			events={{ onSampleUrlChange: (url) => (sampleUrl = url) }}
		/>

		{#if advanced && page}
			<AcerolaSettingsSiteAdvanced
				bind:state={draft}
				data={{ testResult }}
				events={{
					onSourceChange: () => (testResult = null),
					onTest: testOnTab,
					onUseSuggestion: useSuggestion
				}}
				ui={{ testing }}
			/>
		{/if}

		<div class="flex flex-col gap-2 {advanced && page ? 'md:col-span-2' : ''}">
			<button
				type="button"
				class="mt-1 h-11 cursor-pointer rounded-full bg-primary text-sm font-black text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50"
				disabled={!canSave}
				onclick={saveSite}
			>
				{m['sync.settings.custom.save']()}
			</button>
			<button
				type="button"
				class="flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full text-xs font-bold text-muted-foreground hover:bg-surface hover:text-foreground"
				onclick={openAdvanced}
				title={m['sync.settings.custom.advanced.hint']()}
				data-advanced-toggle
			>
				<SlidersHorizontalIcon size={14} />
				{advanced && page
					? m['sync.settings.custom.basic']()
					: m['sync.settings.custom.advanced.label']()}
			</button>
		</div>
	</div>
</AcerolaSheetDialog>

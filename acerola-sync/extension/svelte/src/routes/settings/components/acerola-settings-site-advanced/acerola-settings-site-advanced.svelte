<script module lang="ts">
	import type { CustomSiteInput } from '$lib/api/types';
	import type { SiteTestResult } from '$lib/services/site-test.service';
	import type { ProgressSuggestion } from '$lib/tracking/progress-source';

	export type AcerolaSettingsSiteAdvancedProps = {
		/** The draft being edited: the fields write straight to it. */
		state: CustomSiteInput;
		data: { testResult: SiteTestResult | null };
		events: {
			/** The number source changed: the last test no longer says anything. */
			onSourceChange: () => void;
			/** Asks for the domain permission: must be called inside the click. */
			onTest: () => void;
			onUseSuggestion: (suggestion: ProgressSuggestion) => void;
		};
		ui?: { testing?: boolean };
	};
</script>

<script lang="ts">
	import type { ProgressSource } from '$lib/api/types';
	import AcerolaChipTabs from '$lib/components/acerola-chip-tabs/acerola-chip-tabs.svelte';
	import { m } from '$lib/paraglide/messages';
	import { readsProgressFromPage } from '$lib/tracking/sites/custom';
	import { cn } from '$lib/utils/cn.util';
	import FlaskConicalIcon from '@lucide/svelte/icons/flask-conical';
	import { field } from '../acerola-settings-site-form/acerola-settings-site-form.svelte';

	let {
		state: draft = $bindable(),
		data,
		events,
		ui
	}: AcerolaSettingsSiteAdvancedProps = $props();

	const testResult = $derived(data.testResult);
	const fromPage = $derived(readsProgressFromPage(draft));
</script>

<!-- Where the number comes from and the test on an open tab of the site. -->
<section class="flex flex-col gap-2.5 rounded-tile bg-surface p-4" data-advanced>
	<h3 class="text-sm font-black">{m['sync.settings.custom.progress.title']()}</h3>
	<AcerolaChipTabs
		data={{
			items: [
				{ id: 'url', label: m['sync.settings.custom.source.url']() },
				{ id: 'title', label: m['sync.settings.custom.source.title']() },
				{ id: 'selector', label: m['sync.settings.custom.source.selector']() }
			],
			active: draft.progressSource ?? 'url'
		}}
		events={{
			onSelect: (id) => {
				draft.progressSource = id as ProgressSource;
				events.onSourceChange();
			}
		}}
		ui={{ size: 'sm', class: 'self-start bg-background' }}
	/>
	{#if draft.progressSource === 'selector'}
		<input
			class={cn(field, 'bg-background font-mono text-xs')}
			placeholder={m['sync.settings.custom.progress.selector']()}
			bind:value={draft.progressSelector}
		/>
	{/if}
	{#if fromPage}
		<input
			class={cn(field, 'bg-background font-mono text-xs')}
			placeholder={m['sync.settings.custom.progress.pattern']()}
			aria-label={m['sync.settings.custom.progress.pattern']()}
			bind:value={draft.progressPattern}
		/>
		<p class="px-1 text-xs text-muted-foreground">
			{m['sync.settings.custom.progress.patternHint']()}
		</p>
	{/if}

	<button
		type="button"
		class="mt-auto flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full bg-background text-xs font-black disabled:cursor-not-allowed disabled:opacity-50"
		disabled={ui?.testing || !draft.matchPattern.trim() || !draft.urlPattern.trim()}
		onclick={events.onTest}
		data-test-tab
	>
		<FlaskConicalIcon size={14} />
		{m['sync.settings.custom.test.tab']()}
	</button>

	{#if testResult}
		{#if testResult.status === 'no-tab'}
			<p class="rounded-inner bg-warning-soft px-4 py-2.5 text-xs font-bold text-warning">
				{m['sync.settings.custom.test.noTab']()}
			</p>
		{:else if testResult.status === 'error'}
			<p
				class="rounded-inner bg-destructive-soft px-4 py-2.5 text-xs font-bold text-destructive"
			>
				{m['sync.settings.custom.test.failed']({ message: testResult.message })}
			</p>
		{:else}
			<div
				class="flex flex-col gap-1 rounded-inner px-4 py-2.5 text-xs font-bold {testResult.id &&
				testResult.progress
					? 'bg-success-soft text-success'
					: 'bg-warning-soft text-warning'}"
				data-test-result
			>
				<span class="truncate font-mono text-[11px] font-medium opacity-80">
					{testResult.url}
				</span>
				{#if !testResult.id}
					<span>{m['sync.settings.custom.test.noId']()}</span>
				{:else if !testResult.progress}
					<span>{m['sync.settings.custom.test.noProgress']()}</span>
				{:else}
					<span>
						{m['sync.settings.custom.test.result']({
							id: testResult.id,
							progress: testResult.progress
						})}
					</span>
				{/if}
			</div>
			{#if testResult.suggestion}
				{@const suggestion = testResult.suggestion}
				<div
					class="flex items-center gap-3 rounded-inner bg-info-soft px-4 py-2.5 text-xs font-bold text-info"
					data-suggestion
				>
					<span class="min-w-0 flex-1">
						{m['sync.settings.custom.suggestion.label']({
							text: suggestion.text,
							progress: suggestion.progress
						})}
					</span>
					<button
						type="button"
						class="h-8 flex-none cursor-pointer rounded-full bg-foreground px-4 text-xs font-black text-background"
						onclick={() => events.onUseSuggestion(suggestion)}
					>
						{m['sync.settings.custom.suggestion.use']()}
					</button>
				</div>
			{/if}
		{/if}
	{/if}
</section>

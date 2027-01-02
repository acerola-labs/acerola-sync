<script module lang="ts">
	import type { UserProfile } from '$lib/api/types';

	export type AcerolaSettingsProfileCardProps = {
		data: {
			/** Missing for an instant on logout, while the screen changes. */
			user?: UserProfile;
			serverUrl: string;
		};
		events: { onLogout: () => void };
	};
</script>

<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import LogOutIcon from '@lucide/svelte/icons/log-out';

	let { data, events }: AcerolaSettingsProfileCardProps = $props();
</script>

<!-- Solid color card with a large avatar. -->
<section class="flex items-center gap-4 rounded-card bg-primary p-4 text-primary-foreground">
	{#if data.user?.avatarUrl}
		<img src={data.user.avatarUrl} alt="" class="size-16 rounded-full object-cover" />
	{:else}
		<span
			class="flex size-16 items-center justify-center rounded-full bg-background/20 text-2xl font-black"
		>
			{data.user?.name.slice(0, 1).toUpperCase()}
		</span>
	{/if}
	<div class="min-w-0 flex-1">
		<p class="truncate text-xl leading-tight font-black tracking-tight">
			{data.user?.name}
		</p>
		<p class="truncate text-xs font-semibold opacity-75">{data.serverUrl}</p>
	</div>
	<button
		type="button"
		class="flex size-11 flex-none cursor-pointer items-center justify-center rounded-full bg-background/20 transition-transform hover:scale-105"
		onclick={events.onLogout}
		aria-label={m['sync.settings.logout']()}
		title={m['sync.settings.logout']()}
	>
		<LogOutIcon size={18} />
	</button>
</section>

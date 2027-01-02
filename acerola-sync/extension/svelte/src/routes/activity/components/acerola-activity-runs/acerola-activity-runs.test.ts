import { render, screen } from '@testing-library/svelte';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { SyncRun } from '$lib/api/types';
import { m } from '$lib/paraglide/messages';
import AcerolaActivityRuns from './acerola-activity-runs.svelte';

const run: SyncRun = {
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
};

describe('AcerolaActivityRuns', () => {
	it('marca o sync aberto e avisa a escolha', async () => {
		const onSelect = vi.fn();
		const full: SyncRun = { ...run, id: 2, mode: 'FULL', status: 'FAILED' };
		render(AcerolaActivityRuns, {
			props: { data: { runs: [run, full], activeId: 3 }, events: { onSelect } }
		});
		const [first, second] = screen.getAllByRole('button');
		expect(first).toHaveClass('bg-surface');
		expect(second).not.toHaveClass('bg-surface');
		expect(second).toHaveTextContent(m['sync.activity.mode.full']());
		expect(second.querySelector('.bg-destructive')).not.toBeNull();
		await userEvent.click(second);
		expect(onSelect).toHaveBeenCalledWith(full);
	});
});

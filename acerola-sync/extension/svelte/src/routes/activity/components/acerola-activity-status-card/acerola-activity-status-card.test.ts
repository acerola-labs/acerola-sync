import { render, screen } from '@testing-library/svelte';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { SyncRun } from '$lib/api/types';
import { m } from '$lib/paraglide/messages';
import AcerolaActivityStatusCard from './acerola-activity-status-card.svelte';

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

function setup(data: { run: SyncRun | null; running: boolean }) {
	const onSync = vi.fn();
	const { container } = render(AcerolaActivityStatusCard, {
		props: { data, events: { onSync } }
	});
	return { onSync, card: container.querySelector('section')! };
}

describe('AcerolaActivityStatusCard', () => {
	it('mostra o que o último sync fez e dispara os dois tipos', async () => {
		const { onSync, card } = setup({ run, running: false });
		expect(card).toHaveClass('bg-success-soft');
		expect(screen.getByText(m['sync.activity.upToDate']())).toBeInTheDocument();
		expect(screen.getByText(m['sync.activity.pulled']({ count: 2 }))).toBeInTheDocument();
		await userEvent.click(screen.getByRole('button', { name: m['sync.activity.syncNow']() }));
		expect(onSync).toHaveBeenLastCalledWith(false);
		await userEvent.click(
			screen.getByRole('button', { name: m['sync.activity.full.label']() })
		);
		expect(onSync).toHaveBeenLastCalledWith(true);
	});

	it('falha fica em vermelho', () => {
		const { card } = setup({ run: { ...run, status: 'FAILED' }, running: false });
		expect(card).toHaveClass('bg-destructive-soft');
		expect(screen.getByText(m['sync.activity.failed']())).toBeInTheDocument();
	});

	it('rodando trava os botões e esconde os números', () => {
		setup({ run: { ...run, status: 'RUNNING' }, running: true });
		expect(screen.getByText(m['sync.activity.running']())).toBeInTheDocument();
		for (const button of screen.getAllByRole('button')) expect(button).toBeDisabled();
		expect(screen.queryByText(m['sync.activity.pulled']({ count: 2 }))).toBeNull();
	});

	it('antes do primeiro sync diz que nunca rodou', () => {
		setup({ run: null, running: false });
		expect(screen.getByText(m['sync.activity.never']())).toBeInTheDocument();
	});
});

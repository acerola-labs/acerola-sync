import { render, screen, within } from '@testing-library/svelte';
import { userEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SyncRun } from '$lib/api/types';
import { m } from '$lib/paraglide/messages';
import { app } from '$lib/state/app.svelte';
import { makeLog } from '../../../../tests/fixtures/media';

function run(status: SyncRun['status'], id = 3): SyncRun {
	return {
		id,
		trigger: 'MANUAL',
		status,
		mode: 'INCREMENTAL',
		startedAt: '2026-11-07T12:00:00Z',
		finishedAt: null,
		entriesPulled: 2,
		entriesPushed: 0,
		entriesRemoved: 0,
		anilistRequests: 1,
		error: null
	};
}

const api = {
	syncStatus: vi.fn(),
	history: vi.fn(),
	sync: vi.fn(),
	syncLogs: vi.fn(),
	saveSchedule: vi.fn(),
	saveFullSyncInterval: vi.fn()
};

vi.mock('$lib/state/app.svelte', () => ({
	app: {
		get api() {
			return api;
		},
		mode: 'popup',
		push: vi.fn(),
		handleError: vi.fn(),
		failScreen: vi.fn()
	}
}));

import ActivityPage from '../page.svelte';

describe('ActivityPage', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		api.syncStatus.mockResolvedValue({
			settings: {
				scheduleEnabled: true,
				scheduleTimes: ['12:00:00'],
				fullSyncEveryHours: 24
			},
			runs: [],
			running: false,
			pendingEntries: 0
		});
		api.history.mockResolvedValue([]);
	});

	it('mostra a agenda no horário de Brasília', async () => {
		render(ActivityPage);
		// 12:00 UTC = 09:00 in Brasília.
		expect(await screen.findByText('09:00')).toBeInTheDocument();
		expect(screen.getByText('12:00 UTC')).toBeInTheDocument();
	});

	it('dispara o sync e mostra os logs', async () => {
		const user = userEvent.setup();
		api.sync.mockResolvedValue(run('RUNNING'));
		api.syncLogs.mockResolvedValue({
			run: run('SUCCESS'),
			logs: [makeLog(1, 'Page 1: 2 changed')]
		});
		render(ActivityPage);

		await user.click(await screen.findByRole('button', { name: /Sync now|Sincronizar agora/ }));
		expect(api.sync).toHaveBeenCalledWith(false);
		expect(await screen.findByText('Page 1: 2 changed')).toBeInTheDocument();
	});

	it('salva a agenda convertida para UTC', async () => {
		const user = userEvent.setup();
		render(ActivityPage);
		await screen.findByText('09:00');

		await user.click(screen.getByRole('button', { name: /^Save$|^Salvar$/ }));
		expect(api.saveSchedule).toHaveBeenCalledWith(true, ['12:00:00']);
	});

	it('horário escolhido sem apertar "+" entra junto ao salvar', async () => {
		api.syncStatus.mockResolvedValue({
			settings: { scheduleEnabled: true, scheduleTimes: [], fullSyncEveryHours: 24 },
			runs: [],
			running: false,
			pendingEntries: 0
		});
		const user = userEvent.setup();
		render(ActivityPage);

		await user.click(await screen.findByRole('button', { name: /New time|Novo horário/ }));
		const [hours] = await screen.findAllByRole('listbox', { hidden: true });
		await user.click(
			[...hours.querySelectorAll('button')].find((b) => b.textContent?.trim() === '10')!
		);
		await user.click(screen.getByRole('button', { name: /^Save$|^Salvar$/ }));
		// 10:00 in Brasília = 13:00 UTC.
		expect(api.saveSchedule).toHaveBeenCalledWith(true, ['13:00:00']);
	});

	it('agenda ligada sem nenhum horário não é salva', async () => {
		api.syncStatus.mockResolvedValue({
			settings: { scheduleEnabled: true, scheduleTimes: [], fullSyncEveryHours: 24 },
			runs: [],
			running: false,
			pendingEntries: 0
		});
		const user = userEvent.setup();
		render(ActivityPage);
		await screen.findByRole('button', { name: /New time|Novo horário/ });

		await user.click(screen.getByRole('button', { name: /^Save$|^Salvar$/ }));
		expect(api.saveSchedule).not.toHaveBeenCalled();
	});

	it('lista inteira automática: mostra o intervalo salvo e troca na hora', async () => {
		api.saveFullSyncInterval.mockResolvedValue({});
		render(ActivityPage);
		const tabs = await screen.findByRole('tablist', {
			name: /Lista inteira automática|Automatic full list/
		});
		expect(within(tabs).getByRole('tab', { selected: true })).toHaveTextContent(/Diária|Daily/);

		await userEvent.setup().click(within(tabs).getByRole('tab', { name: /Semanal|Weekly/ }));
		expect(api.saveFullSyncInterval).toHaveBeenCalledWith(168);
		expect(within(tabs).getByRole('tab', { selected: true })).toHaveTextContent(
			/Semanal|Weekly/
		);
	});

	function withRuns(runs: SyncRun[], extra: object = {}) {
		api.syncStatus.mockResolvedValue({
			settings: { scheduleEnabled: false, scheduleTimes: [], fullSyncEveryHours: 24 },
			runs,
			running: false,
			pendingEntries: 0,
			...extra
		});
		api.syncLogs.mockImplementation(async (id: number) => ({
			run: runs.find((item) => item.id === id),
			logs: [makeLog(id, `Log do sync ${id}`)]
		}));
	}

	it('abre os logs do último sync, e os de outro ao escolher na lista', async () => {
		withRuns([run('SUCCESS', 3), { ...run('FAILED', 2), mode: 'FULL' }]);
		render(ActivityPage);
		expect(await screen.findByText('Log do sync 3')).toBeInTheDocument();
		const previous = screen.getAllByRole('listitem');
		await userEvent.click(
			within(previous[1]).getByRole('button', {
				name: new RegExp(m['sync.activity.mode.full']())
			})
		);
		expect(await screen.findByText('Log do sync 2')).toBeInTheDocument();
		expect(screen.getByText(m['sync.activity.failed']())).toBeInTheDocument();
	});

	it('com um sync rodando, trava os botões; pendências aparecem', async () => {
		withRuns([], { running: true, pendingEntries: 4 });
		render(ActivityPage);
		expect(await screen.findByText(m['sync.activity.running']())).toBeInTheDocument();
		expect(screen.getByText(m['sync.activity.pending.label']())).toBeInTheDocument();
		expect(screen.getByRole('button', { name: m['sync.activity.syncNow']() })).toBeDisabled();
	});

	it('pede a lista inteira; erro ao iniciar vai para o tratamento comum', async () => {
		const error = new Error('x');
		api.sync.mockRejectedValue(error);
		render(ActivityPage);
		await userEvent.click(
			await screen.findByRole('button', { name: m['sync.activity.full.label']() })
		);
		expect(api.sync).toHaveBeenCalledWith(true);
		await vi.waitFor(() => expect(app.handleError).toHaveBeenCalledWith(error));
	});

	it('remove e adiciona horário antes de salvar, sem repetir', async () => {
		render(ActivityPage);
		const add = await screen.findByRole('button', { name: m['sync.activity.addTime']() });
		await screen.findByText('12:00 UTC');
		// 09:00 is already there and is also what the picker starts with.
		await userEvent.click(add);
		expect(screen.getAllByText('12:00 UTC')).toHaveLength(1);
		await userEvent.click(screen.getByRole('button', { name: m['sync.common.remove']() }));
		expect(screen.getByText(m['sync.activity.noTimes']())).toBeInTheDocument();
		await userEvent.click(screen.getByRole('switch'));
		await userEvent.click(screen.getByRole('button', { name: m['sync.common.save']() }));
		expect(api.saveSchedule).toHaveBeenCalledWith(false, []);
	});

	it('intervalo que não salva volta ao anterior', async () => {
		api.saveFullSyncInterval.mockRejectedValue(new Error('x'));
		render(ActivityPage);
		const tabs = await screen.findByRole('tablist', {
			name: m['sync.activity.full.interval']()
		});
		await userEvent.click(
			within(tabs).getByRole('tab', { name: m['sync.activity.full.weekly']() })
		);
		await vi.waitFor(() =>
			expect(within(tabs).getByRole('tab', { selected: true })).toHaveTextContent(
				m['sync.activity.full.daily']()
			)
		);
		expect(app.handleError).toHaveBeenCalled();
	});

	it('o histórico conta os itens e abre a obra', async () => {
		api.history.mockResolvedValue([
			{
				id: 1,
				mediaId: 5,
				title: 'Frieren',
				coverUrl: null,
				source: 'MANUAL',
				previous: 2,
				progress: 3,
				createdAt: '2026-11-07T12:00:00Z'
			}
		]);
		render(ActivityPage);
		const tab = screen.getByRole('tab', { name: new RegExp(m['sync.activity.tab.history']()) });
		await vi.waitFor(() => expect(tab).toHaveTextContent('1'));
		await userEvent.click(tab);
		const item = await screen.findByRole('button', { name: /Frieren/ });
		expect(item).toHaveTextContent('2 → 3');
		await userEvent.click(item);
		expect(app.push).toHaveBeenCalledWith({ name: 'media', mediaId: 5 });
	});

	it('sem histórico, explica o que aparece ali', async () => {
		render(ActivityPage);
		await userEvent.click(
			screen.getByRole('tab', { name: new RegExp(m['sync.activity.tab.history']()) })
		);
		expect(await screen.findByText(m['sync.activity.history.empty']())).toBeInTheDocument();
	});

	it('falha ao carregar abre a tela de erro', async () => {
		const error = new Error('x');
		api.syncStatus.mockRejectedValue(error);
		render(ActivityPage);
		await vi.waitFor(() => expect(app.failScreen).toHaveBeenCalledWith(error));
	});
});

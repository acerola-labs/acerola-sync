import { beforeEach, describe, expect, it, vi } from 'vitest';
import { STORAGE_KEYS } from '$lib/constants/storage-keys';
import { makeEntryWithMedia } from '../../../../tests/fixtures/media';

const mocks = vi.hoisted(() => ({
	stored: new Map<string, unknown>(),
	entries: vi.fn(),
	create: vi.fn(async () => {}),
	badge: vi.fn(async () => {})
}));
vi.mock('wxt/browser', () => ({
	browser: {
		runtime: { getURL: (path: string) => path },
		notifications: { create: mocks.create },
		action: {
			setBadgeText: mocks.badge,
			setBadgeBackgroundColor: async () => {},
			setTitle: async () => {}
		}
	}
}));
vi.mock('wxt/utils/storage', () => ({
	storage: {
		getItem: async (key: string) => mocks.stored.get(key) ?? null,
		setItem: async (key: string, value: unknown) => void mocks.stored.set(key, value)
	}
}));
vi.mock('$lib/services/session.service', () => ({
	getAuthedApi: async () => ({ entries: mocks.entries })
}));

import { checkAiringNow } from './check.service';

type Query = { status: string; offset?: number };
const planned = (id: number, status = 'NOT_YET_RELEASED') =>
	makeEntryWithMedia({ status: 'PLANNING' }, { id, status });

describe('checkAiringNow', () => {
	beforeEach(() => mocks.stored.clear());

	it('lê os planejados página por página, até o fim', async () => {
		mocks.entries.mockImplementation(async ({ status, offset = 0 }: Query) => {
			if (status !== 'PLANNING') return [];
			const size = offset === 0 ? 200 : 1;
			return Array.from({ length: size }, (_, index) => planned(offset + index + 1));
		});
		await checkAiringNow();
		const offsets = mocks.entries.mock.calls
			.map(([query]) => query as Query)
			.filter((query) => query.status === 'PLANNING')
			.map((query) => query.offset);
		expect(offsets).toEqual([0, 200]);
		expect(Object.keys(mocks.stored.get(STORAGE_KEYS.plannedSeen) as object)).toHaveLength(201);
	});

	it('falha nos animes em andamento não impede o aviso dos planejados', async () => {
		vi.spyOn(console, 'warn').mockImplementation(() => {});
		mocks.stored.set(STORAGE_KEYS.plannedSeen, {
			1: { status: 'NOT_YET_RELEASED', premiere: null, released: false }
		});
		mocks.entries.mockImplementation(async ({ status }: Query) => {
			if (status === 'PLANNING') return [planned(1, 'RELEASING')];
			throw new Error('offline');
		});
		await checkAiringNow();
		expect(mocks.badge).not.toHaveBeenCalled();
		expect(mocks.create).toHaveBeenCalledWith('released:1', expect.anything());
	});
});

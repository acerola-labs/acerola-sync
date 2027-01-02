import { beforeEach, describe, expect, it, vi } from 'vitest';
import { STORAGE_KEYS } from '$lib/constants/storage-keys';

const stored = vi.hoisted(() => new Map<string, unknown>());
vi.mock('wxt/utils/storage', () => ({
	storage: {
		getItem: async (key: string) => stored.get(key) ?? null,
		setItem: async (key: string, value: unknown) => void stored.set(key, value),
		removeItem: async (key: string) => void stored.delete(key)
	}
}));

import { getAuthedApi, getSession, saveSession } from './session.service';

const SESSION = {
	token: 'tok',
	user: { id: 1, name: 'vinicius', avatarUrl: null, siteUrl: null }
};

describe('session.service', () => {
	beforeEach(() => stored.clear());

	it('guarda, lê e apaga a sessão', async () => {
		await saveSession(SESSION);
		expect(await getSession()).toEqual(SESSION);
		await saveSession(null);
		expect(stored.has(STORAGE_KEYS.session)).toBe(false);
	});

	it('só há cliente com servidor e sessão', async () => {
		expect(await getAuthedApi()).toBeNull();
		await saveSession(SESSION);
		expect(await getAuthedApi()).toBeNull();
		stored.set(STORAGE_KEYS.serverUrl, 'https://sync.test');
		expect(await getAuthedApi()).not.toBeNull();
		await saveSession(null);
		expect(await getAuthedApi()).toBeNull();
	});
});

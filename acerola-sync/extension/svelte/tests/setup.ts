import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/svelte';
import { afterEach, vi } from 'vitest';

// Mock to work around jsdom and radix/bits-ui pointer events issues
if (typeof window !== 'undefined') {
	window.HTMLElement.prototype.hasPointerCapture = vi.fn();
	window.HTMLElement.prototype.releasePointerCapture = vi.fn();
	window.HTMLElement.prototype.scrollIntoView = vi.fn();
	// jsdom has no layout, so `offsetParent` is always null. GSAP reads that as "not displayed" and,
	// when a tween with a transform starts, takes the element out of the page to measure it: a
	// focused field inside loses focus and the rest of what a test types is lost.
	Object.defineProperty(window.HTMLElement.prototype, 'offsetParent', {
		configurable: true,
		get(this: HTMLElement) {
			return this.parentElement;
		}
	});
	// @ts-ignore: Simple mock for tests that resolves hasPointerCapture
	window.PointerEvent = class PointerEvent extends Event {};

	// jsdom does not implement ResizeObserver/IntersectionObserver, used by actions like
	// `slidingIndicator` and `AcerolaSectionNav` (scroll-spy). Guarded with `if (!X)` so as not
	// to step on stubs a specific test already registers to drive the callbacks by hand (e.g.
	// `comic-page.test.ts`).
	if (!window.ResizeObserver) {
		window.ResizeObserver = class ResizeObserver {
			observe = vi.fn();
			unobserve = vi.fn();
			disconnect = vi.fn();
		};
	}
	if (!window.IntersectionObserver) {
		// @ts-ignore: minimal stub, enough for code that only calls observe/disconnect
		window.IntersectionObserver = class IntersectionObserver {
			observe = vi.fn();
			unobserve = vi.fn();
			disconnect = vi.fn();
		};
	}

	// Mock localStorage
	Object.defineProperty(window, 'localStorage', {
		value: {
			getItem: vi.fn(),
			setItem: vi.fn(),
			removeItem: vi.fn(),
			clear: vi.fn()
		},
		writable: true
	});

	// matchMedia mock: a plain function, NOT `vi.fn()`: several test files call
	// `vi.resetAllMocks()` in their own `beforeEach`, which would wipe a spy's implementation
	// and return `undefined` from `window.matchMedia(...)` for the rest of that file, breaking
	// any code that reads `.matches` on the result (e.g. `motion.util.ts` checking
	// `prefers-reduced-motion`). No test asserts on this global mock today
	// (`is-mobile.test.ts` registers its own, isolated, when it needs to spy on calls).
	Object.defineProperty(window, 'matchMedia', {
		writable: true,
		value: (query: string) => ({
			matches: false,
			media: query,
			onchange: null,
			addListener: vi.fn(), // Deprecated
			removeListener: vi.fn(), // Deprecated
			addEventListener: vi.fn(),
			removeEventListener: vi.fn(),
			dispatchEvent: vi.fn()
		})
	});
}

// WXT storage mock: jsdom has no `chrome.storage`. Default behavior: returns null (no saved
// value), like the Tauri store mock in acerola-reader.
vi.mock('wxt/utils/storage', () => ({
	storage: {
		getItem: vi.fn().mockResolvedValue(null),
		setItem: vi.fn().mockResolvedValue(undefined)
	}
}));

afterEach(async () => {
	cleanup();
	await new Promise((resolve) => setTimeout(resolve, 30));
	vi.clearAllMocks();
});

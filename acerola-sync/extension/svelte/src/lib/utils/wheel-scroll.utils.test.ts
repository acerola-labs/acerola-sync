import { beforeEach, describe, expect, it } from 'vitest';
import { wheelScroll } from './wheel-scroll.utils';

const MAX = 200;

describe('wheelScroll', () => {
	let node: HTMLElement;
	let left: number;

	beforeEach(() => {
		node = document.createElement('div');
		left = 0;
		// jsdom has no layout: clamps like a browser would.
		Object.defineProperty(node, 'scrollLeft', {
			get: () => left,
			set: (value: number) => (left = Math.min(MAX, Math.max(0, value)))
		});
	});

	function wheel(init: WheelEventInit) {
		const event = new WheelEvent('wheel', { cancelable: true, ...init });
		node.dispatchEvent(event);
		return event;
	}

	it('a roda comum rola a faixa para os lados e segura a tela', () => {
		wheelScroll(node);
		expect(wheel({ deltaY: 120 }).defaultPrevented).toBe(true);
		expect(left).toBe(120);
		wheel({ deltaY: -50 });
		expect(left).toBe(70);
	});

	it('na ponta, a tela continua rolando', () => {
		wheelScroll(node);
		expect(wheel({ deltaY: -120 }).defaultPrevented).toBe(false);
		left = MAX;
		expect(wheel({ deltaY: 120 }).defaultPrevented).toBe(false);
	});

	it('não mexe em Shift, Ctrl nem na rolagem lateral do trackpad', () => {
		wheelScroll(node);
		wheel({ deltaY: 120, shiftKey: true });
		wheel({ deltaY: 120, ctrlKey: true });
		wheel({ deltaX: 80, deltaY: 10 });
		expect(left).toBe(0);
	});

	it('converte linhas em pixels', () => {
		wheelScroll(node);
		wheel({ deltaY: 3, deltaMode: 1 });
		expect(left).toBe(48);
	});

	it('para de ouvir ao desmontar', () => {
		const action = wheelScroll(node);
		if (action) action.destroy?.();
		wheel({ deltaY: 120 });
		expect(left).toBe(0);
	});
});

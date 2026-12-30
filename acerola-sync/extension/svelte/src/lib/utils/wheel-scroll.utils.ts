import type { Action } from 'svelte/action';

/// Pixels per wheel "line": Firefox may report the wheel in lines instead of pixels.
const LINE_HEIGHT = 16;

/// A plain mouse wheel scrolls a horizontal strip sideways, no Shift needed. At either end the
/// event is left alone, so the screen behind keeps scrolling.
export const wheelScroll: Action<HTMLElement> = (node) => {
	function onWheel(event: WheelEvent) {
		// Shift + wheel and trackpads already scroll sideways; Ctrl + wheel is zoom.
		if (event.shiftKey || event.ctrlKey) return;
		if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
		const before = node.scrollLeft;
		node.scrollLeft += event.deltaY * (event.deltaMode === 1 ? LINE_HEIGHT : 1);
		if (node.scrollLeft !== before) event.preventDefault();
	}

	// Explicitly not passive: a passive listener cannot stop the screen from scrolling along.
	node.addEventListener('wheel', onWheel, { passive: false });
	return { destroy: () => node.removeEventListener('wheel', onWheel) };
};

import type { Attachment } from 'svelte/attachments';
import type { CheckState } from '$lib/onboarding';

/** Keep a native checkbox's checked + indeterminate in sync with a tri-state (re-runs when `state` changes) */
export const triState =
	(state: CheckState): Attachment<HTMLInputElement> =>
	(node) => {
		node.checked = state === 'checked';
		node.indeterminate = state === 'mixed';
	};

export const focusOnMount: Attachment<HTMLElement> = (node) => {
	node.focus({ preventScroll: false });
};

/** Drag & drop a file onto a dropzone (attachment, so svelte a11y lint doesn't flag static-element handlers) */
export const dropTarget =
	(onfile: (file: File) => void, ondrag: (on: boolean) => void): Attachment<HTMLElement> =>
	(node) => {
		const handleDragOver = (event: DragEvent) => {
			event.preventDefault();
			ondrag(true);
		};
		const handleDragLeave = (event: DragEvent) => {
			if (event.relatedTarget instanceof Node && node.contains(event.relatedTarget)) return;
			ondrag(false);
		};
		const handleDrop = (event: DragEvent) => {
			event.preventDefault();
			ondrag(false);
			const file = event.dataTransfer?.files?.[0];
			if (file) onfile(file);
		};

		node.addEventListener('dragover', handleDragOver);
		node.addEventListener('dragleave', handleDragLeave);
		node.addEventListener('drop', handleDrop);

		return () => {
			node.removeEventListener('dragover', handleDragOver);
			node.removeEventListener('dragleave', handleDragLeave);
			node.removeEventListener('drop', handleDrop);
		};
	};

/** In-process change notifications so open tabs refetch after an agent edits their data */
type Listener = {
	onChange: () => void;
	onClose?: () => void;
};

const listeners = new Map<string, Set<Listener>>();

export function subscribeUserChanges(
	userId: string,
	onChange: () => void,
	onClose?: () => void
): () => void {
	let set = listeners.get(userId);
	if (!set) listeners.set(userId, (set = new Set()));
	const entry: Listener = { onChange, onClose };
	set.add(entry);
	return () => {
		set.delete(entry);
		if (set.size === 0 && listeners.get(userId) === set) listeners.delete(userId);
	};
}

export function notifyUserChanged(userId: string): void {
	for (const listener of [...(listeners.get(userId) ?? [])]) {
		try {
			listener.onChange();
		} catch {
			// a closed stream; its own cleanup removes it
		}
	}
}

/** Notify and close every active SSE stream for this user (e.g. after account deletion) */
export function closeUserStreams(userId: string): void {
	const set = listeners.get(userId);
	if (!set) return;
	const entries = [...set];
	listeners.delete(userId);
	for (const listener of entries) {
		try {
			listener.onClose?.();
		} catch {
			// stream already closed
		}
	}
}

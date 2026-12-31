import {
	THEME_STORAGE_KEY,
	applyThemeToDocument,
	parseThemePreference,
	readStoredTheme,
	resolveTheme,
	writeStoredTheme,
	type ResolvedTheme,
	type ThemePreference
} from '$lib/theme';

function safeLocalStorage(): Storage | null {
	if (typeof window === 'undefined') return null;
	try {
		return window.localStorage;
	} catch {
		return null;
	}
}

class ThemeStore {
	preference = $state<ThemePreference>('system');
	prefersDark = $state(false);
	resolved = $derived<ResolvedTheme>(resolveTheme(this.preference, this.prefersDark));

	#initialized = false;

	/** Bind to localStorage and prefers-color-scheme; returns a cleanup callback */
	init(): () => void {
		if (typeof window === 'undefined') return () => {};

		const media =
			typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: dark)') : null;
		const sync = () => {
			this.preference = readStoredTheme(safeLocalStorage());
			this.prefersDark = media?.matches ?? false;
			applyThemeToDocument(resolveTheme(this.preference, this.prefersDark), document);
		};

		sync();
		if (this.#initialized) return () => {};
		this.#initialized = true;

		const onMediaChange = (event: MediaQueryListEvent) => {
			this.prefersDark = event.matches;
			applyThemeToDocument(resolveTheme(this.preference, this.prefersDark), document);
		};

		const onStorage = (event: StorageEvent) => {
			if (event.key !== THEME_STORAGE_KEY && event.key !== null) return;
			this.preference = parseThemePreference(event.newValue);
			applyThemeToDocument(resolveTheme(this.preference, this.prefersDark), document);
		};

		media?.addEventListener('change', onMediaChange);
		window.addEventListener('storage', onStorage);

		return () => {
			this.#initialized = false;
			media?.removeEventListener('change', onMediaChange);
			window.removeEventListener('storage', onStorage);
		};
	}

	set(next: ThemePreference): void {
		this.preference = next;
		if (typeof window !== 'undefined') {
			writeStoredTheme(next, safeLocalStorage());
			applyThemeToDocument(resolveTheme(next, this.prefersDark), document);
		}
	}
}

export const theme = new ThemeStore();

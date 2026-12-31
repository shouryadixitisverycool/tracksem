export type ThemePreference = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'tracksem:theme';

export const THEME_PREFERENCES: readonly ThemePreference[] = ['system', 'light', 'dark'];

export const THEME_COLORS: Record<ResolvedTheme, string> = {
	dark: '#0b0d17',
	light: '#f4f6fb'
};

/** Normalize any stored/raw value to a valid preference, defaulting to 'system' */
export function parseThemePreference(value: unknown): ThemePreference {
	return value === 'light' || value === 'dark' || value === 'system' ? value : 'system';
}

/** Resolve a preference against the OS prefers-color-scheme: dark setting */
export function resolveTheme(preference: ThemePreference, prefersDark: boolean): ResolvedTheme {
	if (preference === 'dark' || preference === 'light') return preference;
	return prefersDark ? 'dark' : 'light';
}

/** Cycle system → light → dark → system for compact toggle buttons */
export function nextThemePreference(current: ThemePreference): ThemePreference {
	if (current === 'system') return 'light';
	if (current === 'light') return 'dark';
	return 'system';
}

export function readStoredTheme(storage?: Pick<Storage, 'getItem'> | null): ThemePreference {
	if (!storage) return 'system';
	try {
		return parseThemePreference(storage.getItem(THEME_STORAGE_KEY));
	} catch {
		return 'system';
	}
}

export function writeStoredTheme(
	preference: ThemePreference,
	storage?: Pick<Storage, 'setItem'> | null
): void {
	if (!storage) return;
	try {
		storage.setItem(THEME_STORAGE_KEY, preference);
	} catch {
		// Private browsing or disabled storage; the in-memory theme still updates
	}
}

/** Apply the resolved theme to <html> and the browser theme-color meta tag */
export function applyThemeToDocument(resolved: ResolvedTheme, doc?: Document): void {
	if (!doc) return;
	const root = doc.documentElement;
	root.dataset.theme = resolved;
	root.classList.toggle('dark', resolved === 'dark');
	root.style.colorScheme = resolved;
	const meta = doc.querySelector('meta[name="theme-color"]');
	if (meta) meta.setAttribute('content', THEME_COLORS[resolved]);
}

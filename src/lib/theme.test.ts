import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
	THEME_COLORS,
	THEME_STORAGE_KEY,
	applyThemeToDocument,
	nextThemePreference,
	parseThemePreference,
	readStoredTheme,
	resolveTheme,
	writeStoredTheme
} from './theme.ts';

const HERE = dirname(fileURLToPath(import.meta.url));

test('parseThemePreference accepts valid values and defaults unknown ones to system', () => {
	assert.equal(parseThemePreference('dark'), 'dark');
	assert.equal(parseThemePreference('light'), 'light');
	assert.equal(parseThemePreference('system'), 'system');
	assert.equal(parseThemePreference(null), 'system');
	assert.equal(parseThemePreference(undefined), 'system');
	assert.equal(parseThemePreference('sepia'), 'system');
	assert.equal(parseThemePreference(42), 'system');
});

test('resolveTheme respects explicit light/dark and follows OS preference for system', () => {
	assert.equal(resolveTheme('dark', false), 'dark');
	assert.equal(resolveTheme('dark', true), 'dark');
	assert.equal(resolveTheme('light', true), 'light');
	assert.equal(resolveTheme('light', false), 'light');
	assert.equal(resolveTheme('system', true), 'dark');
	assert.equal(resolveTheme('system', false), 'light');
});

test('nextThemePreference cycles system -> light -> dark -> system', () => {
	assert.equal(nextThemePreference('system'), 'light');
	assert.equal(nextThemePreference('light'), 'dark');
	assert.equal(nextThemePreference('dark'), 'system');
});

test('readStoredTheme and writeStoredTheme round-trip and tolerate storage errors', () => {
	const map = new Map<string, string>();
	const storage = {
		getItem: (key: string) => map.get(key) ?? null,
		setItem: (key: string, value: string) => {
			map.set(key, value);
		}
	};

	assert.equal(readStoredTheme(storage), 'system');
	writeStoredTheme('light', storage);
	assert.equal(map.get(THEME_STORAGE_KEY), 'light');
	assert.equal(readStoredTheme(storage), 'light');

	map.set(THEME_STORAGE_KEY, 'corrupt');
	assert.equal(readStoredTheme(storage), 'system');

	const throwingStorage = {
		getItem() {
			throw new Error('blocked');
		},
		setItem() {
			throw new Error('blocked');
		}
	};
	assert.equal(readStoredTheme(throwingStorage), 'system');
	assert.doesNotThrow(() => writeStoredTheme('dark', throwingStorage));
	assert.equal(readStoredTheme(null), 'system');
});

test('applyThemeToDocument updates dataset, dark class, colorScheme, and theme-color meta', () => {
	const classes = new Set<string>();
	let metaContent = '';
	const doc = {
		documentElement: {
			dataset: {} as Record<string, string>,
			classList: {
				toggle(name: string, force?: boolean) {
					if (force) classes.add(name);
					else classes.delete(name);
				}
			},
			style: { colorScheme: '' }
		},
		querySelector(selector: string) {
			if (selector !== 'meta[name="theme-color"]') return null;
			return {
				setAttribute(_name: string, value: string) {
					metaContent = value;
				}
			};
		}
	} as unknown as Document;

	applyThemeToDocument('light', doc);
	assert.equal(doc.documentElement.dataset.theme, 'light');
	assert.equal(classes.has('dark'), false);
	assert.equal(doc.documentElement.style.colorScheme, 'light');
	assert.equal(metaContent, THEME_COLORS.light);

	applyThemeToDocument('dark', doc);
	assert.equal(doc.documentElement.dataset.theme, 'dark');
	assert.equal(classes.has('dark'), true);
	assert.equal(doc.documentElement.style.colorScheme, 'dark');
	assert.equal(metaContent, THEME_COLORS.dark);
});

test('app.html FOUC script stays in sync with THEME_STORAGE_KEY and THEME_COLORS', () => {
	const html = readFileSync(resolve(HERE, '../app.html'), 'utf8');
	assert.ok(html.includes(`'${THEME_STORAGE_KEY}'`), 'app.html should read THEME_STORAGE_KEY');
	assert.ok(html.includes(`'${THEME_COLORS.dark}'`), 'app.html should use THEME_COLORS.dark');
	assert.ok(html.includes(`'${THEME_COLORS.light}'`), 'app.html should use THEME_COLORS.light');
});

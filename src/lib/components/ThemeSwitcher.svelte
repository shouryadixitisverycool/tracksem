<script lang="ts">
	import { theme } from '$lib/stores/theme.svelte';
	import { nextThemePreference, THEME_PREFERENCES, type ThemePreference } from '$lib/theme';

	interface Props {
		compact?: boolean;
	}

	let { compact = false }: Props = $props();

	const LABELS: Record<ThemePreference, string> = {
		system: 'system',
		light: 'light',
		dark: 'dark'
	};

	const titleText = $derived(
		theme.preference === 'system'
			? `Theme: system (${theme.resolved}). Click to switch to ${LABELS[nextThemePreference(theme.preference)]}.`
			: `Theme: ${theme.preference}. Click to switch to ${LABELS[nextThemePreference(theme.preference)]}.`
	);
</script>

{#snippet icon(pref: ThemePreference)}
	{#if pref === 'light'}
		<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true">
			<circle cx="8" cy="8" r="3" />
			<path d="M8 1.5v1.6M8 12.9v1.6M1.5 8h1.6M12.9 8h1.6M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M12.6 3.4l-1.1 1.1M4.5 11.5l-1.1 1.1" />
		</svg>
	{:else if pref === 'dark'}
		<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
			<path d="M13.2 10.2A5.5 5.5 0 0 1 5.8 2.8a5.5 5.5 0 1 0 7.4 7.4Z" />
		</svg>
	{:else}
		<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
			<rect x="2" y="2.5" width="12" height="8.5" rx="1.5" />
			<path d="M5.5 13.5h5M8 11v2.5" />
		</svg>
	{/if}
{/snippet}

{#if compact}
	<button
		type="button"
		class="compact mono"
		title={titleText}
		aria-label={titleText}
		onclick={() => theme.set(nextThemePreference(theme.preference))}
	>
		<span class="ico">{@render icon(theme.preference)}</span>
		<span>{LABELS[theme.preference]}</span>
	</button>
{:else}
	<div class="segmented mono" role="group" aria-label="Theme preference">
		{#each THEME_PREFERENCES as option (option)}
			<button
				type="button"
				class:active={theme.preference === option}
				aria-pressed={theme.preference === option}
				onclick={() => theme.set(option)}
			>
				<span class="ico">{@render icon(option)}</span>
				<span>{LABELS[option]}</span>
			</button>
		{/each}
	</div>
{/if}

<style>
	.ico {
		display: inline-flex;
		width: 13px;
		height: 13px;
		flex-shrink: 0;
	}

	.ico :global(svg) {
		width: 100%;
		height: 100%;
	}

	.compact {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		background: var(--bg-control);
		border: 1px solid var(--border-default);
		border-radius: 6px;
		padding: 0.35rem 0.55rem;
		color: var(--text-secondary);
		font-size: 0.68rem;
		cursor: pointer;
		transition: color 0.15s ease, border-color 0.15s ease, background 0.15s ease;
	}

	.compact:hover {
		color: var(--text-strong);
		border-color: var(--border-hover);
		background: var(--bg-control-hover);
	}

	.compact:focus-visible {
		outline: 2px solid var(--tone-accent);
		outline-offset: 2px;
	}

	.segmented {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		border: 1px solid var(--border-default);
		border-radius: 6px;
		overflow: hidden;
		background: var(--bg-input);
	}

	.segmented button {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
		padding: 0.5rem 0.65rem;
		background: transparent;
		border: none;
		color: var(--text-muted);
		font-size: 0.75rem;
		font-family: inherit;
		cursor: pointer;
		transition: background 0.15s ease, color 0.15s ease;
	}

	.segmented button:hover:not(.active) {
		background: var(--bg-control);
		color: var(--text-primary);
	}

	.segmented button.active {
		background: var(--tone-accent-bg);
		color: var(--tone-accent);
	}

	.segmented button:focus-visible {
		outline: none;
		box-shadow: inset 0 0 0 2px var(--tone-accent);
	}
</style>

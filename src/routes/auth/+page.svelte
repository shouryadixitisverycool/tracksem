<script lang="ts">
	import { base, resolve } from '$app/paths';
	import ThemeSwitcher from '$lib/components/ThemeSwitcher.svelte';
	import type { PageData } from './$types';

	let { data: pageData }: { data: PageData } = $props();

	let mode = $state<'login' | 'register'>('login');
	let name = $state('');
	let rollNumber = $state('');
	let password = $state('');
	let confirm = $state('');
	let error = $state<string | null>(null);
	let busy = $state(false);

	function switchMode(next: 'login' | 'register') {
		mode = next;
		error = null;
	}

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		error = null;
		if (mode === 'register' && password !== confirm) {
			error = "passwords don't match";
			return;
		}
		busy = true;
		try {
			const path = mode === 'login' ? resolve('/api/auth/login') : resolve('/api/auth/register');
			const body = mode === 'login' ? { rollNumber, password } : { name, rollNumber, password };
			const res = await fetch(path, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(body)
			});
			if (res.ok) {
				// Full load so the grades store starts fresh for this account
				window.location.assign(pageData.next ? `${base}${pageData.next}` : resolve('/'));
				return;
			}
			const data = (await res.json().catch(() => null)) as { error?: string } | null;
			error = data?.error ?? `something went wrong (${res.status})`;
		} catch {
			error = 'network error, try again';
		} finally {
			busy = false;
		}
	}
</script>

<svelte:head>
	<title>tracksem — {mode === 'login' ? 'sign in' : 'create account'}</title>
</svelte:head>

<div class="page">
	<div class="theme-corner">
		<ThemeSwitcher compact />
	</div>

	<form class="card" onsubmit={submit}>
		<div class="brand">
			<div class="brand-icon mono">&gt;_</div>
			<div>
				<div class="brand-title mono">tracksem</div>
				<div class="brand-sub mono">your grades, only visible to you</div>
			</div>
		</div>

		<div class="tabs mono" role="tablist">
			<button type="button" role="tab" aria-selected={mode === 'login'} class:active={mode === 'login'} onclick={() => switchMode('login')}>
				sign in
			</button>
			<button type="button" role="tab" aria-selected={mode === 'register'} class:active={mode === 'register'} onclick={() => switchMode('register')}>
				create account
			</button>
		</div>

		{#if mode === 'register'}
			<label class="field mono">
				<span>name</span>
				<input bind:value={name} autocomplete="name" maxlength="100" required />
			</label>
		{/if}

		<label class="field mono">
			<span>roll number</span>
			<input bind:value={rollNumber} autocomplete="username" inputmode="text" maxlength="20" required />
		</label>

		<label class="field mono">
			<span>password</span>
			<input
				type="password"
				bind:value={password}
				autocomplete={mode === 'login' ? 'current-password' : 'new-password'}
				minlength={mode === 'register' ? 8 : undefined}
				required
			/>
		</label>

		{#if mode === 'register'}
			<label class="field mono">
				<span>confirm password</span>
				<input type="password" bind:value={confirm} autocomplete="new-password" minlength="8" required />
			</label>
		{/if}

		{#if error}
			<p class="error mono" role="alert">{error}</p>
		{/if}

		<button class="submit mono" type="submit" disabled={busy}>
			{#if busy}
				…
			{:else}
				&gt; {mode === 'login' ? 'sign in' : 'create account'}
			{/if}
		</button>
	</form>
</div>

<style>
	.page {
		position: relative;
		min-height: 100vh;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 1.5rem;
		background: var(--bg-page);
	}

	.theme-corner {
		position: absolute;
		top: 1rem;
		right: 1rem;
	}

	.card {
		width: 100%;
		max-width: 400px;
		background: var(--bg-surface);
		border: 1px solid var(--border-default);
		border-radius: 12px;
		padding: 2rem;
		display: flex;
		flex-direction: column;
		gap: 1.1rem;
	}

	.brand {
		display: flex;
		align-items: center;
		gap: 0.75rem;
	}

	.brand-icon {
		font-size: 1.5rem;
		color: var(--tone-accent);
		line-height: 1;
	}

	.brand-title {
		font-size: 1.1rem;
		font-weight: 700;
		color: var(--text-strong);
		letter-spacing: -0.02em;
	}

	.brand-sub {
		font-size: 0.7rem;
		color: var(--text-muted);
		margin-top: 2px;
	}

	.tabs {
		display: grid;
		grid-template-columns: 1fr 1fr;
		border: 1px solid var(--border-default);
		border-radius: 6px;
		overflow: hidden;
		background: var(--bg-input);
	}

	.tabs button {
		padding: 0.5rem;
		background: none;
		border: none;
		color: var(--text-muted);
		font-size: 0.75rem;
		font-family: inherit;
		cursor: pointer;
	}

	.tabs button.active {
		background: var(--tone-accent-bg);
		color: var(--tone-accent);
	}

	.field {
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
		font-size: 0.7rem;
		color: var(--text-muted);
	}

	.field input {
		padding: 0.6rem 0.75rem;
		background: var(--bg-input);
		border: 1px solid var(--border-default);
		border-radius: 6px;
		color: var(--text-primary);
		font-size: 0.85rem;
		font-family: inherit;
	}

	.field input:focus {
		outline: none;
		border-color: var(--tone-accent-border-strong);
	}

	.error {
		margin: 0;
		font-size: 0.72rem;
		color: var(--tone-danger);
	}

	.submit {
		padding: 0.7rem 1rem;
		background: var(--tone-accent-bg);
		border: 1px solid var(--tone-accent-border);
		border-radius: 6px;
		color: var(--tone-accent);
		font-size: 0.85rem;
		cursor: pointer;
		transition: all 0.15s ease;
	}

	.submit:hover:not(:disabled) {
		background: var(--tone-accent-bg-hover);
		border-color: var(--tone-accent-border-strong);
	}

	.submit:disabled {
		opacity: 0.6;
		cursor: default;
	}

	.mono {
		font-family: 'JetBrains Mono', 'Fira Code', monospace;
	}
</style>

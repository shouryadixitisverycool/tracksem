<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { base, resolve } from '$app/paths';
	import { page } from '$app/state';
	import { getGrades } from '$lib/stores/grades.svelte';
	import { theme } from '$lib/stores/theme.svelte';
	import ThemeSwitcher from '$lib/components/ThemeSwitcher.svelte';

	type Message = { text: string; error: boolean } | null;
	type Access = 'read' | 'write';
	type TokenInfo = {
		id: string;
		name: string;
		scopes: string[];
		createdAt: number;
		lastUsedAt: number | null;
		expiresAt: number | null;
	};
	type ConnectedApp = { id: string; clientName: string; scopes: string[]; createdAt: number; lastUsedAt: number | null };
	type Change = {
		id: string;
		createdAt: number;
		actor: string;
		tool: string;
		summary: string;
		courseId: string | null;
		undoneAt: number | null;
		canUndo: boolean;
	};

	const grades = getGrades();
	const mcpUrl = $derived(`${page.url.origin}${base}/mcp`);

	// password
	let currentPassword = $state('');
	let newPassword = $state('');
	let confirm = $state('');
	let passwordMessage = $state<Message>(null);
	let passwordBusy = $state(false);

	// account deletion
	let deleteConfirmOpen = $state(false);
	let deletePassword = $state('');
	let deleteMessage = $state<Message>(null);
	let deleteBusy = $state(false);
	let accountDeleted = false;
	let deleteTriggerEl = $state<HTMLButtonElement | null>(null);
	let deleteInputEl = $state<HTMLInputElement | null>(null);

	// agent access
	let copied = $state(false);

	// access tokens
	let tokens = $state<TokenInfo[]>([]);
	let tokenMessage = $state<Message>(null);
	let tokenBusy = $state(false);
	let newName = $state('');
	let newAccess = $state<Access>('read');
	let newExpiry = $state('90');
	let createdToken = $state<string | null>(null);
	let tokenCopied = $state(false);

	// connected apps
	let apps = $state<ConnectedApp[]>([]);
	let appMessage = $state<Message>(null);
	let appBusy = $state<string | null>(null);

	// agent changes
	let changes = $state<Change[]>([]);
	let changeMessage = $state<Message>(null);
	let changeBusy = $state<string | null>(null);

	function errorText(error: unknown): string {
		return error instanceof Error ? error.message : 'something went wrong';
	}

	/** Fetch JSON from the API; non-2xx responses throw the server's error message */
	async function request<T>(url: string, method = 'GET', body?: unknown): Promise<T> {
		let res: Response;
		try {
			res = await fetch(url, {
				method,
				headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
				body: body === undefined ? undefined : JSON.stringify(body)
			});
		} catch {
			throw new Error('network error, try again');
		}
		if (!res.ok) {
			if (res.status === 401) {
				grades.clearPendingForSignOut();
				window.location.assign(resolve('/auth'));
			}
			const data = (await res.json().catch(() => null)) as { error?: string } | null;
			throw new Error(data?.error ?? `something went wrong (${res.status})`);
		}
		return (await res.json()) as T;
	}

	async function copy(text: string, which: 'mcp' | 'token') {
		try {
			await navigator.clipboard.writeText(text);
			if (which === 'mcp') copied = true;
			else tokenCopied = true;
		} catch {
			// clipboard unavailable; the text is still selectable
		}
	}

	async function submitPassword(event: SubmitEvent) {
		event.preventDefault();
		passwordMessage = null;
		if (newPassword !== confirm) {
			passwordMessage = { text: "new passwords don't match", error: true };
			return;
		}
		passwordBusy = true;
		try {
			await request(resolve('/api/auth/password'), 'POST', { currentPassword, newPassword });
			currentPassword = newPassword = confirm = '';
			passwordMessage = { text: 'password changed. other devices were signed out', error: false };
		} catch (error) {
			passwordMessage = { text: errorText(error), error: true };
		} finally {
			passwordBusy = false;
		}
	}

	async function openDeleteAccount() {
		deleteConfirmOpen = true;
		deleteMessage = null;
		await tick();
		deleteInputEl?.focus();
	}

	async function submitDeleteAccount(event: SubmitEvent) {
		event.preventDefault();
		deleteMessage = null;
		if (!deletePassword) {
			deleteMessage = { text: 'enter your current password to confirm', error: true };
			return;
		}
		deleteBusy = true;
		try {
			await request(resolve('/api/auth/delete'), 'POST', { currentPassword: deletePassword });
			accountDeleted = true;
			window.dispatchEvent(new CustomEvent('tracksem:account-deleted'));
			window.location.assign(resolve('/auth'));
		} catch (error) {
			if (accountDeleted) return;
			deleteMessage = { text: errorText(error), error: true };
			deleteBusy = false;
		}
	}

	async function cancelDeleteAccount() {
		deleteConfirmOpen = false;
		deletePassword = '';
		deleteMessage = null;
		await tick();
		deleteTriggerEl?.focus();
	}

	async function loadTokens() {
		try {
			tokens = (await request<{ tokens: TokenInfo[] }>(resolve('/api/tokens'))).tokens;
		} catch (error) {
			tokenMessage = { text: errorText(error), error: true };
		}
	}

	async function loadApps() {
		try {
			apps = (await request<{ apps: ConnectedApp[] }>(resolve('/api/connected-apps'))).apps;
		} catch (error) {
			appMessage = { text: errorText(error), error: true };
		}
	}

	async function loadChanges() {
		try {
			changes = (await request<{ changes: Change[] }>(`${resolve('/api/agent-changes')}?limit=30`)).changes;
		} catch (error) {
			changeMessage = { text: errorText(error), error: true };
		}
	}

	async function createToken(event: SubmitEvent) {
		event.preventDefault();
		tokenMessage = null;
		createdToken = null;
		tokenBusy = true;
		const days = newExpiry === 'never' ? null : Number(newExpiry);
		try {
			const result = await request<{ token: string }>(resolve('/api/tokens'), 'POST', {
				name: newName,
				access: newAccess,
				expiresInDays: days
			});
			createdToken = result.token;
			tokenCopied = false;
			newName = '';
			await loadTokens();
		} catch (error) {
			tokenMessage = { text: errorText(error), error: true };
		} finally {
			tokenBusy = false;
		}
	}

	async function revokeToken(token: TokenInfo) {
		tokenMessage = null;
		try {
			await request(resolve('/api/tokens'), 'DELETE', { id: token.id });
			tokenMessage = { text: `revoked ${token.name}`, error: false };
			await loadTokens();
		} catch (error) {
			tokenMessage = { text: errorText(error), error: true };
		}
	}

	async function disconnectApp(app: ConnectedApp) {
		appBusy = app.id;
		appMessage = null;
		try {
			await request(resolve('/api/connected-apps'), 'DELETE', { id: app.id });
			appMessage = { text: `disconnected ${app.clientName}`, error: false };
			await loadApps();
		} catch (error) {
			appMessage = { text: errorText(error), error: true };
		} finally {
			appBusy = null;
		}
	}

	async function undoChange(change: Change) {
		changeBusy = change.id;
		changeMessage = null;
		try {
			await request(resolve('/api/agent-changes/undo'), 'POST', { id: change.id });
			changeMessage = { text: 'undone', error: false };
			await loadChanges();
			await grades.refresh();
		} catch (error) {
			changeMessage = { text: errorText(error), error: true };
		} finally {
			changeBusy = null;
		}
	}

	function onVisibilityChange() {
		if (document.visibilityState === 'visible') loadChanges();
	}

	onMount(() => {
		loadTokens();
		loadApps();
		loadChanges();
		const onAccountDeleted = () => {
			accountDeleted = true;
		};
		window.addEventListener('tracksem:account-deleted', onAccountDeleted);
		return () => window.removeEventListener('tracksem:account-deleted', onAccountDeleted);
	});

	const EXPIRY_LABELS: Record<string, string> = { '30': '30 days', '90': '90 days', '365': '1 year', never: 'never' };

	/** "3m ago", "2d ago", or a date for anything older than a week */
	function ago(ms: number): string {
		const diff = Date.now() - ms;
		const minutes = Math.floor(diff / 60_000);
		if (minutes < 1) return 'just now';
		if (minutes < 60) return `${minutes}m ago`;
		const hours = Math.floor(minutes / 60);
		if (hours < 24) return `${hours}h ago`;
		const days = Math.floor(hours / 24);
		if (days < 7) return `${days}d ago`;
		return new Date(ms).toLocaleDateString();
	}

	function lastUsed(ms: number | null): string {
		return ms === null ? 'never' : ago(ms);
	}

	function expiry(ms: number | null): string {
		if (ms === null) return 'never';
		return ms < Date.now() ? 'expired' : new Date(ms).toLocaleDateString();
	}

	function accessLabel(scopes: string[]): string {
		return scopes.includes('write') ? 'read & edit' : 'read only';
	}
</script>

<svelte:head>
	<title>tracksem — account</title>
</svelte:head>

<svelte:window
	onkeydown={(event) => {
		if (event.key === 'Escape' && deleteConfirmOpen && !deleteBusy) cancelDeleteAccount();
	}}
/>
<svelte:document onvisibilitychange={onVisibilityChange} />

<div class="page">
	<header class="top">
		<a href={resolve('/')} class="back mono">← back</a>
		<div class="who mono">
			{page.data.user?.name}
			<span>{page.data.user?.rollNumber}</span>
		</div>
	</header>

	<section class="card" aria-labelledby="appearance-title">
		<h2 id="appearance-title" class="title mono">appearance</h2>
		<p class="hint">
			{#if theme.preference === 'system'}
				Following your device theme (currently {theme.resolved}).
			{:else}
				Always using {theme.preference} mode on this browser.
			{/if}
		</p>
		<ThemeSwitcher />
	</section>

	<section class="card" aria-labelledby="agent-access-title">
		<h2 id="agent-access-title" class="title mono">agent access</h2>
		<p class="hint">Let an AI agent read or edit your grades through this MCP server.</p>

		<div class="copy-row">
			<code class="mono url">{mcpUrl}</code>
			<button class="small mono" type="button" onclick={() => copy(mcpUrl, 'mcp')}>
				{copied ? 'copied' : 'copy'}
			</button>
		</div>

		<div class="howto">
			<h3 class="mono">claude.ai, ChatGPT, Claude Desktop</h3>
			<p class="hint">
				Add a custom connector with this URL. You will sign in here and choose read-only or read &amp; edit.
			</p>
		</div>

		<div class="howto">
			<h3 class="mono">Claude Code, Cursor, other clients with headers</h3>
			<p class="hint">Create an access token below, then run:</p>
			<pre class="cmd mono">claude mcp add --transport http tracksem {mcpUrl} --header "Authorization: Bearer &lt;token&gt;"</pre>
		</div>
	</section>

	<section class="card" aria-labelledby="tokens-title">
		<h2 id="tokens-title" class="title mono">access tokens</h2>

		{#if createdToken}
			<div class="new-token" role="group" aria-label="new access token">
				<p class="mono strong">copy this token now</p>
				<code class="mono token">{createdToken}</code>
				<p class="hint">It won't be shown again.</p>
				<div class="row">
					<button class="small mono" type="button" onclick={() => copy(createdToken!, 'token')}>
						{tokenCopied ? 'copied' : 'copy token'}
					</button>
					<button class="small mono" type="button" onclick={() => (createdToken = null)}>dismiss</button>
				</div>
			</div>
		{/if}

		{#if tokens.length === 0}
			<p class="hint">No active tokens.</p>
		{:else}
			<ul class="list">
				{#each tokens as token (token.id)}
					<li class="item">
						<div class="item-main">
							<span class="mono name">{token.name}</span>
							<span class="meta mono">
								{accessLabel(token.scopes)} · created {ago(token.createdAt)} · last used {lastUsed(token.lastUsedAt)} ·
								expires {expiry(token.expiresAt)}
							</span>
						</div>
						<button class="danger small mono" type="button" aria-label="revoke {token.name}" onclick={() => revokeToken(token)}>
							revoke
						</button>
					</li>
				{/each}
			</ul>
		{/if}

		<form class="form" onsubmit={createToken}>
			<label class="field mono">
				<span>name</span>
				<input type="text" bind:value={newName} maxlength="60" placeholder="e.g. claude code laptop" required />
			</label>
			<label class="field mono">
				<span>access</span>
				<select bind:value={newAccess}>
					<option value="read">read only</option>
					<option value="write">read &amp; edit</option>
				</select>
			</label>
			<label class="field mono">
				<span>expires</span>
				<select bind:value={newExpiry}>
					{#each Object.entries(EXPIRY_LABELS) as [value, label] (value)}
						<option {value}>{label}</option>
					{/each}
				</select>
			</label>
			{#if tokenMessage}
				<p class="message mono" class:error={tokenMessage.error} role="status">{tokenMessage.text}</p>
			{/if}
			<button class="submit mono" type="submit" disabled={tokenBusy || tokens.length >= 20}>
				{tokenBusy ? '…' : '> create token'}
			</button>
		</form>
	</section>

	<section class="card" aria-labelledby="apps-title">
		<h2 id="apps-title" class="title mono">connected apps</h2>
		{#if apps.length === 0}
			<p class="hint">No apps connected through OAuth.</p>
		{:else}
			<ul class="list">
				{#each apps as app (app.id)}
					<li class="item">
						<div class="item-main">
							<span class="mono name">{app.clientName}</span>
							<span class="meta mono">
								{accessLabel(app.scopes)} · connected {ago(app.createdAt)} · last used {lastUsed(app.lastUsedAt)}
							</span>
						</div>
						<button
							class="danger small mono"
							type="button"
							aria-label="disconnect {app.clientName}"
							disabled={appBusy === app.id}
							onclick={() => disconnectApp(app)}
						>
							disconnect
						</button>
					</li>
				{/each}
			</ul>
		{/if}
		{#if appMessage}
			<p class="message mono" class:error={appMessage.error} role="status">{appMessage.text}</p>
		{/if}
	</section>

	<section class="card" aria-labelledby="changes-title">
		<h2 id="changes-title" class="title mono">agent changes</h2>
		{#if changes.length === 0}
			<p class="hint">No changes from agents yet.</p>
		{:else}
			<ul class="list">
				{#each changes as change (change.id)}
					<li class="item">
						<div class="item-main">
							<span class="mono name">{change.summary}</span>
							<span class="meta mono">{change.actor} · {ago(change.createdAt)}</span>
						</div>
						{#if change.canUndo}
							<button
								class="small mono"
								type="button"
								aria-label="undo: {change.summary}"
								disabled={changeBusy === change.id}
								onclick={() => undoChange(change)}
							>
								undo
							</button>
						{:else}
							<span class="tag mono">undone</span>
						{/if}
					</li>
				{/each}
			</ul>
		{/if}
		{#if changeMessage}
			<p class="message mono" class:error={changeMessage.error} role="status">{changeMessage.text}</p>
		{/if}
	</section>

	<form class="card" onsubmit={submitPassword}>
		<h2 class="title mono">password</h2>
		<label class="field mono">
			<span>current password</span>
			<input type="password" bind:value={currentPassword} autocomplete="current-password" required />
		</label>
		<label class="field mono">
			<span>new password</span>
			<input type="password" bind:value={newPassword} autocomplete="new-password" minlength="8" required />
		</label>
		<label class="field mono">
			<span>confirm new password</span>
			<input type="password" bind:value={confirm} autocomplete="new-password" minlength="8" required />
		</label>

		{#if passwordMessage}
			<p class="message mono" class:error={passwordMessage.error} role="status">{passwordMessage.text}</p>
		{/if}

		<button class="submit mono" type="submit" disabled={passwordBusy}>
			{passwordBusy ? '…' : '> change password'}
		</button>
	</form>

	<section class="card danger-card" aria-labelledby="danger-zone-title">
		<h2 id="danger-zone-title" class="title danger-title mono">danger zone</h2>
		<p class="hint">
			Permanently delete your account, all semesters, courses, marks, access tokens, connected apps, and agent history.
			This cannot be undone — export a backup from the dashboard first if you want a copy.
		</p>

		{#if !deleteConfirmOpen}
			<div>
				<button
					bind:this={deleteTriggerEl}
					class="danger small mono"
					type="button"
					onclick={openDeleteAccount}
				>
					delete account…
				</button>
			</div>
		{:else}
			<form class="form danger-form" onsubmit={submitDeleteAccount}>
				<p class="danger-warning mono">
					Enter your current password to permanently delete {page.data.user?.rollNumber}.
				</p>
				<label class="field mono">
					<span>current password</span>
					<input
						bind:this={deleteInputEl}
						type="password"
						bind:value={deletePassword}
						autocomplete="current-password"
						disabled={deleteBusy}
						required
					/>
				</label>

				{#if deleteMessage}
					<p class="message mono" class:error={deleteMessage.error} role="alert">{deleteMessage.text}</p>
				{/if}

				<div class="row">
					<button class="submit danger mono" type="submit" disabled={deleteBusy || !deletePassword}>
						{deleteBusy ? 'deleting…' : '> permanently delete account'}
					</button>
					<button class="small neutral mono" type="button" disabled={deleteBusy} onclick={cancelDeleteAccount}>
						cancel
					</button>
				</div>
			</form>
		{/if}
	</section>
</div>

<style>
	.page {
		min-height: 100vh;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 1rem;
		padding: 1.5rem;
		background: var(--bg-page);
	}

	.top {
		width: 100%;
		max-width: 640px;
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
	}

	.back {
		font-size: 0.72rem;
		color: var(--text-muted);
		text-decoration: none;
	}

	.back:hover {
		color: var(--tone-accent);
	}

	.who {
		font-size: 0.95rem;
		color: var(--text-strong);
		text-align: right;
	}

	.who span {
		display: block;
		margin-top: 2px;
		font-size: 0.7rem;
		color: var(--text-muted);
	}

	.card {
		width: 100%;
		max-width: 640px;
		background: var(--bg-surface);
		border: 1px solid var(--border-default);
		border-radius: 12px;
		padding: 1.5rem;
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.danger-card {
		border-color: var(--tone-danger-border);
	}

	.title {
		margin: 0;
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--text-primary);
	}

	.danger-title {
		color: var(--tone-danger);
	}

	.danger-warning {
		margin: 0;
		font-size: 0.72rem;
		line-height: 1.5;
		color: var(--tone-danger);
	}

	.howto h3 {
		margin: 0 0 0.25rem;
		font-size: 0.72rem;
		font-weight: 600;
		color: var(--text-secondary);
	}

	.hint {
		margin: 0;
		font-size: 0.72rem;
		line-height: 1.5;
		color: var(--text-muted);
	}

	.strong {
		margin: 0;
		font-size: 0.72rem;
		color: var(--tone-caution);
	}

	.copy-row,
	.row {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		flex-wrap: wrap;
	}

	.url,
	.token {
		flex: 1;
		min-width: 0;
		padding: 0.55rem 0.7rem;
		background: var(--bg-input);
		border: 1px solid var(--border-default);
		border-radius: 6px;
		font-size: 0.72rem;
		color: var(--tone-accent);
		overflow-wrap: anywhere;
	}

	.cmd {
		margin: 0.4rem 0 0;
		padding: 0.6rem 0.7rem;
		background: var(--bg-input);
		border: 1px solid var(--border-default);
		border-radius: 6px;
		font-size: 0.68rem;
		color: var(--text-primary);
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}

	.new-token {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		padding: 1rem;
		border: 1px solid var(--tone-caution-border);
		border-radius: 8px;
		background: var(--tone-caution-bg);
	}

	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}

	.item {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 0.75rem;
		padding: 0.65rem 0.75rem;
		border: 1px solid var(--border-default);
		border-radius: 6px;
	}

	.item-main {
		display: flex;
		flex-direction: column;
		gap: 3px;
		min-width: 0;
	}

	.name {
		font-size: 0.8rem;
		color: var(--text-primary);
		overflow-wrap: anywhere;
	}

	.meta {
		font-size: 0.66rem;
		color: var(--text-muted);
	}

	.tag {
		flex-shrink: 0;
		font-size: 0.66rem;
		color: var(--text-muted);
	}

	.form {
		display: flex;
		flex-direction: column;
		gap: 0.9rem;
		padding-top: 0.5rem;
		border-top: 1px solid var(--border-subtle);
	}

	.danger-form {
		border-top-color: var(--tone-danger-border);
	}

	.field {
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
		font-size: 0.7rem;
		color: var(--text-muted);
	}

	.field input,
	.field select {
		padding: 0.6rem 0.75rem;
		background: var(--bg-input);
		border: 1px solid var(--border-default);
		border-radius: 6px;
		color: var(--text-primary);
		font-size: 0.85rem;
		font-family: inherit;
	}

	.field input:focus,
	.field select:focus {
		outline: none;
		border-color: var(--tone-accent-border-strong);
	}

	.message {
		margin: 0;
		font-size: 0.72rem;
		color: var(--tone-ok);
	}

	.message.error {
		color: var(--tone-danger);
	}

	.submit,
	.small {
		padding: 0.55rem 0.9rem;
		background: var(--tone-accent-bg);
		border: 1px solid var(--tone-accent-border);
		border-radius: 6px;
		color: var(--tone-accent);
		font-size: 0.8rem;
		cursor: pointer;
		white-space: nowrap;
	}

	.submit {
		padding: 0.7rem 1rem;
		font-size: 0.85rem;
	}

	.submit:hover:not(:disabled),
	.small:hover:not(:disabled) {
		background: var(--tone-accent-bg-hover);
		border-color: var(--tone-accent-border-strong);
	}

	.submit:disabled,
	.small:disabled {
		opacity: 0.6;
		cursor: default;
	}

	.neutral {
		background: transparent;
		border-color: var(--border-default);
		color: var(--text-secondary);
	}

	.neutral:hover:not(:disabled) {
		background: var(--bg-control-hover);
		border-color: var(--border-hover);
		color: var(--text-primary);
	}

	.danger {
		background: var(--tone-danger-bg);
		border-color: var(--tone-danger-border);
		color: var(--tone-danger);
	}

	.danger:hover:not(:disabled) {
		background: var(--tone-danger-bg-hover);
		border-color: var(--tone-danger-border-strong);
	}

	.mono {
		font-family: 'JetBrains Mono', 'Fira Code', monospace;
	}
</style>

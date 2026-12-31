<script lang="ts">
	import type { OnboardingWizard } from './wizard.svelte';

	type Props = {
		wizard: OnboardingWizard;
		onretry: () => void | Promise<void>;
		onback: () => void | Promise<void>;
	};

	let { wizard, onretry, onback }: Props = $props();
	const sum = $derived(wizard.summary);
	let checking = $state(false);

	async function handleBack(): Promise<void> {
		if (checking) return;
		checking = true;
		try {
			await onback();
		} finally {
			checking = false;
		}
	}
</script>

<section class="ob-create">
	{#if wizard.phase === 'creating'}
		<div class="ob-create-card" role="status" aria-live="polite" aria-busy="true">
			<p class="ob-create-text mono">
				creating {sum.semesters} semester{sum.semesters === 1 ? '' : 's'} and {sum.courses} course{sum.courses === 1 ? '' : 's'}…
			</p>
			<div class="ob-progress" aria-hidden="true"></div>
		</div>
	{:else}
		<div class="ob-create-card">
			<h2 class="ob-section-label mono">// couldn't create your semesters</h2>
			<p class="ob-error mono" role="alert">{wizard.error ?? 'something went wrong'}</p>
			{#if !wizard.partialCommit}
				<p class="ob-create-safe">
					{#if wizard.uncertain}
						we couldn't confirm whether your semesters were saved — try again once you're back online (existing semesters won't be duplicated).
					{:else}
						nothing was saved — your existing semesters are unchanged.
					{/if}
				</p>
			{/if}
			<div class="ob-create-actions">
				<button type="button" class="ob-btn-ghost mono" disabled={checking} onclick={handleBack}>
					{checking ? 'checking…' : '← back to review'}
				</button>
				<button type="button" class="ob-btn-primary mono" disabled={checking} onclick={onretry}>
					try again
				</button>
			</div>
		</div>
	{/if}
</section>

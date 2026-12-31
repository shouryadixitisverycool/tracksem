<script lang="ts">
	import { formatCredits } from '$lib/onboarding';
	import type { OnboardingWizard } from './wizard.svelte';

	type Props = {
		wizard: OnboardingWizard;
		oncreate: () => void;
	};

	let { wizard, oncreate }: Props = $props();
	const sum = $derived(wizard.summary);
	const activeSem = $derived(wizard.picked.find((p) => p.key === wizard.activeKey) ?? null);
</script>

<div class="ob-bar" role="region" aria-label="selection summary">
	<p class="ob-bar-summary mono" aria-live="polite" aria-atomic="true">
		{#if sum.semesters === 0}
			<span class="ob-bar-empty">select at least one semester</span>
		{:else}
			<span>
				{sum.semesters} semester{sum.semesters === 1 ? '' : 's'} · {sum.courses} course{sum.courses === 1 ? '' : 's'} · {formatCredits(sum.credits)} cr
			</span>
			{#if activeSem}
				<span> · active: <strong class="ob-bar-active">{activeSem.label}</strong></span>
			{/if}
			{#if sum.emptySemesters > 0}
				<span class="ob-bar-caution"> · {sum.emptySemesters} empty</span>
			{/if}
		{/if}
	</p>

	<button
		type="button"
		class="ob-btn-primary ob-bar-cta mono"
		disabled={sum.semesters === 0 || wizard.phase === 'creating'}
		onclick={oncreate}
	>
		{#if sum.semesters === 0}
			create semesters →
		{:else}
			create {sum.semesters} semester{sum.semesters === 1 ? '' : 's'} →
		{/if}
	</button>
</div>

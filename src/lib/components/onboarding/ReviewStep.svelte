<script lang="ts">
	import type { OnboardingWizard } from './wizard.svelte';
	import CurrentSemesterBar from './CurrentSemesterBar.svelte';
	import SemesterAccordion from './SemesterAccordion.svelte';
	import SelectionBar from './SelectionBar.svelte';

	type Props = {
		wizard: OnboardingWizard;
		oncreate: () => void;
		onback: () => void;
	};

	let { wizard, oncreate, onback }: Props = $props();
	const draft = $derived(wizard.draft!);
	const allZeroCourses = $derived(draft.semesters.every((s) => s.courses.length === 0));
</script>

<div class="ob-review">
	<button type="button" class="ob-back mono" onclick={onback}>← change programme</button>

	{#if draft.subtitle}
		<p class="ob-review-sub">{draft.subtitle}</p>
	{/if}

	{#if draft.note}
		<p class="ob-note">{draft.note}</p>
	{/if}

	{#if !wizard.firstRun}
		<p class="ob-review-note mono">
			added alongside your {wizard.existing.length} existing semester{wizard.existing.length === 1 ? '' : 's'} — nothing is overwritten.
		</p>
	{/if}

	{#if draft.semesters.length > 1}
		<CurrentSemesterBar {wizard} />
	{/if}

	{#if allZeroCourses}
		<p class="ob-note">
			no prescribed coursework — semesters are created empty; add courses from the dashboard
		</p>
	{/if}

	<div class="ob-list-head">
		<h2 class="ob-section-label mono">// semesters</h2>
		<div class="ob-list-actions mono">
			<button type="button" class="ob-link mono" onclick={() => wizard.selectAll()}>
				select all
			</button>
			<span aria-hidden="true">·</span>
			<button type="button" class="ob-link mono" onclick={() => wizard.clearAll()}>
				clear
			</button>
			<span aria-hidden="true">·</span>
			<button
				type="button"
				class="ob-link mono"
				onclick={() => wizard.setAllExpanded(!wizard.allExpanded)}
			>
				{wizard.allExpanded ? 'collapse all' : 'expand all'}
			</button>
		</div>
	</div>

	<ul class="ob-sem-list" role="list">
		{#each draft.semesters as semester (semester.key)}
			<SemesterAccordion {wizard} {semester} />
		{/each}
	</ul>

	<SelectionBar {wizard} {oncreate} />
</div>

<script lang="ts">
	import {
		formatCredits,
		programBadge,
		semesterSummary,
		type NextSemesterSuggestion
	} from '$lib/onboarding';

	type Props = {
		suggestion: NextSemesterSuggestion;
		busy: boolean;
		disabled?: boolean;
		error: string | null;
		uncertain?: boolean;
		partialCommit?: boolean;
		oncreate: () => void;
		onreview: () => void;
	};

	let {
		suggestion,
		busy,
		disabled = false,
		error,
		uncertain = false,
		partialCommit = false,
		oncreate,
		onreview
	}: Props = $props();
	const uid = $props.id();
	const info = $derived(semesterSummary(suggestion.branch, suggestion.semester));
	const locked = $derived(busy || disabled);
</script>

<section class="ob-next" aria-labelledby="{uid}-heading">
	<h2 id="{uid}-heading" class="ob-section-label mono">// next up</h2>
	<div class="ob-next-row">
		<div class="ob-next-info">
			<span class="ob-badge mono">{programBadge(suggestion.branch)}</span>
			<span class="ob-next-sem mono">{suggestion.semester}</span>
			<span class="ob-next-meta mono">
				{#if info.courses > 0}
					{info.courses} course{info.courses === 1 ? '' : 's'} · {formatCredits(info.credits)} cr{#if info.templated > 0} · {info.templated} pre-filled{/if}
				{:else}
					no prescribed courses
				{/if}
			</span>
		</div>
		<div class="ob-next-actions">
			<button type="button" class="ob-btn-primary mono" disabled={locked} onclick={oncreate}>
				{busy ? 'creating…' : `create ${suggestion.semester.toLowerCase()}`}
			</button>
			<button type="button" class="ob-btn-ghost mono" disabled={locked} onclick={onreview}>
				review first
			</button>
		</div>
	</div>
	{#if error}
		<p class="ob-error mono" role="alert">
			{#if partialCommit}
				{error}
			{:else if uncertain}
				{error} — couldn't confirm whether it was saved (retrying won't duplicate it).
			{:else}
				{error} — nothing was saved; your existing semesters are unchanged.
			{/if}
		</p>
	{/if}
</section>

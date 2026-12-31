<script lang="ts">
	import { untrack } from 'svelte';
	import { LABEL_MAX } from '$lib/onboarding';
	import { ApiError, UnknownOutcomeError, getGrades } from '$lib/stores/grades.svelte';
	import { focusOnMount } from './attachments';

	type Props = {
		defaultLabel: string;
		semesterId: string;
		disabled?: boolean;
		onbusy?: (busy: boolean) => void;
		ondone: () => void | Promise<void>;
	};

	let { defaultLabel, semesterId, disabled = false, onbusy, ondone }: Props = $props();
	const grades = getGrades();
	const uid = $props.id();

	let label = $state(untrack(() => defaultLabel));
	let busy = $state(false);
	let error = $state<string | null>(null);

	async function handleSubmit(event: SubmitEvent): Promise<void> {
		event.preventDefault();
		if (disabled || busy) return;
		const trimmed = label.trim().slice(0, LABEL_MAX);
		if (!trimmed) return;
		busy = true;
		onbusy?.(true);
		error = null;
		try {
			await grades.createSemester(trimmed, 'custom', trimmed, false, semesterId);
			await ondone();
		} catch (err) {
			const root = err instanceof UnknownOutcomeError ? err.causeError : err;
			if (root instanceof TypeError) {
				error = "couldn't reach the server — check your connection and try again";
			} else if (root instanceof ApiError) {
				error = root.message;
			} else {
				error = 'could not create the semester';
			}
			busy = false;
			onbusy?.(false);
		}
	}
</script>

<form class="ob-panel-body" onsubmit={handleSubmit}>
	<p class="ob-panel-copy">
		an empty semester you fill yourself — you'll land on the dashboard ready to add courses.
	</p>

	<div class="ob-field">
		<label class="ob-field-label mono" for="{uid}-label">// semester label</label>
		<input
			id="{uid}-label"
			class="ob-input mono"
			type="text"
			maxlength={LABEL_MAX}
			enterkeyhint="done"
			bind:value={label}
			disabled={disabled || busy}
			spellcheck="false"
			{@attach focusOnMount}
		/>
	</div>

	<button type="submit" class="ob-btn-primary mono" disabled={disabled || busy || !label.trim()}>
		{busy ? 'creating…' : 'create empty semester'}
	</button>

	{#if error}
		<p class="ob-error mono" role="alert">{error}</p>
	{/if}
</form>

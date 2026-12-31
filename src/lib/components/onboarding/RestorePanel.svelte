<script lang="ts">
	import { untrack } from 'svelte';
	import type { ParsedCurriculumTemplate } from '$lib/curriculumTemplate';
	import { BACKUP_MAX_BYTES, classifyJson } from '$lib/onboarding';
	import { ApiError, getGrades } from '$lib/stores/grades.svelte';
	import JsonDropzone from './JsonDropzone.svelte';

	type Props = {
		initialText?: string;
		disabled?: boolean;
		onbusy?: (busy: boolean) => void;
		onrestored: () => void | Promise<void>;
		onreviewinstead: (raw: unknown, parsed: ParsedCurriculumTemplate) => void;
	};

	let { initialText = '', disabled = false, onbusy, onrestored, onreviewinstead }: Props = $props();
	const grades = getGrades();
	const uid = $props.id();

	let text = $state(untrack(() => initialText));
	let fileName = $state<string | null>(null);
	let fileError = $state<string | null>(null);
	let restoring = $state(false);
	let restoreError = $state<string | null>(null);

	const result = $derived(
		fileError ? ({ kind: 'error', message: fileError } as const) : classifyJson(text)
	);

	function handleChange(next: {
		text: string;
		fileName: string | null;
		via: 'file' | 'paste' | 'clear';
		tooLarge?: boolean;
		readError?: boolean;
	}): void {
		text = next.text;
		fileName = next.fileName;
		fileError = next.tooLarge
			? 'file is too large (max 5 MB)'
			: next.readError
				? 'could not read file — make sure it is a JSON file'
				: null;
		restoreError = null;
	}

	async function handleRestore(): Promise<void> {
		if (disabled || restoring || result.kind !== 'backup' || result.semesters === 0) return;
		restoring = true;
		onbusy?.(true);
		restoreError = null;
		try {
			await grades.importData(text);
			await onrestored();
		} catch (error) {
			if (error instanceof TypeError || (error instanceof ApiError && error.status >= 500)) {
				restoreError =
					"couldn't confirm the restore — check the dashboard before trying again so the backup isn't imported twice";
			} else if (error instanceof ApiError) {
				restoreError =
					error.status === 413
						? 'backup file is too large for the server to accept (413)'
						: error.message;
			} else {
				restoreError = 'restore failed';
			}
			restoring = false;
			onbusy?.(false);
		}
	}
</script>

<div class="ob-panel-body">
	<p class="ob-panel-copy">
		upload or paste a tracksem JSON backup to restore your semesters, scores, and class stats.
	</p>

	<JsonDropzone
		id="{uid}-json"
		label="choose or drop backup JSON"
		placeholder={`{"app":"tracksem","version":1,"semesters":[...]}`}
		maxBytes={BACKUP_MAX_BYTES}
		{text}
		{fileName}
		disabled={disabled || restoring}
		onchange={handleChange}
	/>

	{#if result.kind === 'error'}
		<p class="ob-error mono" role="alert">{result.message}</p>
	{:else if result.kind === 'template'}
		<div class="ob-notice">
			<span>this is a curriculum template —</span>
			<button
				type="button"
				class="ob-link mono"
				disabled={disabled || restoring}
				onclick={() => onreviewinstead(result.raw, result.parsed)}
			>
				review it instead →
			</button>
		</div>
	{:else if result.kind === 'backup'}
		<div class="ob-preview-box">
			<div class="ob-preview-title mono">
				{result.semesters} semester{result.semesters === 1 ? '' : 's'} · {result.courses} course{result.courses === 1 ? '' : 's'}
			</div>
			{#if result.labels.length > 0}
				<div class="ob-preview-meta mono">
					{result.labels.join(' · ')}{#if result.semesters > result.labels.length} · +{result.semesters - result.labels.length} more{/if}
				</div>
			{/if}
			{#if result.semesters === 0}
				<p class="ob-error mono" role="alert">this backup contains no semesters</p>
			{:else}
				<p class="ob-panel-copy">
					everything in the file is added as new semesters (labels end in “(imported)”) — nothing you already have is changed.
				</p>
				<button
					type="button"
					class="ob-btn-primary mono"
					disabled={disabled || restoring}
					onclick={handleRestore}
				>
					{restoring
						? 'restoring…'
						: `restore ${result.semesters} semester${result.semesters === 1 ? '' : 's'}`}
				</button>
			{/if}
		</div>
	{/if}

	{#if restoreError}
		<p class="ob-error mono" role="alert">{restoreError}</p>
	{/if}
</div>

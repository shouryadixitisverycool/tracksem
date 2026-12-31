<script lang="ts">
	import { untrack } from 'svelte';
	import type { ParsedCurriculumTemplate } from '$lib/curriculumTemplate';
	import { BACKUP_MAX_BYTES, classifyJson } from '$lib/onboarding';
	import JsonDropzone from './JsonDropzone.svelte';

	type Props = {
		initialText?: string;
		disabled?: boolean;
		onreview: (raw: unknown, parsed: ParsedCurriculumTemplate) => void;
		onrestoreinstead: (text: string) => void;
	};

	let { initialText = '', disabled = false, onreview, onrestoreinstead }: Props = $props();
	const uid = $props.id();

	let text = $state(untrack(() => initialText));
	let fileName = $state<string | null>(null);
	let fileError = $state<string | null>(null);

	const result = $derived(
		fileError ? ({ kind: 'error', message: fileError } as const) : classifyJson(text)
	);

	const totalCourses = $derived(
		result.kind === 'template'
			? result.parsed.semesters.reduce((sum, sem) => sum + sem.courses.length, 0)
			: 0
	);

	function handleChange(next: {
		text: string;
		fileName: string | null;
		via: 'file' | 'paste' | 'clear';
		tooLarge?: boolean;
		readError?: boolean;
	}): void {
		if (next.tooLarge) {
			text = '';
			fileName = next.fileName;
			fileError = 'file is too large (max 5 MB)';
			return;
		}
		if (next.readError) {
			text = '';
			fileName = next.fileName;
			fileError = 'could not read file — make sure it is a JSON file';
			return;
		}
		fileError = null;
		if (next.via === 'file') {
			const classified = classifyJson(next.text);
			if (classified.kind === 'template') {
				onreview(classified.raw, classified.parsed);
				return;
			}
		}
		text = next.text;
		fileName = next.fileName;
	}

	const formatExample = `{
  "template_name": "My College CSE",
  "semesters": [
    {
      "name": "Semester 1",
      "courses": [
        { "course_code": "CS101", "course_name": "Intro to CS", "credits": 4 }
      ]
    }
  ]
}`;
</script>

<div class="ob-panel-body">
	<p class="ob-panel-copy">
		drop or paste a GradeVault or tracksem curriculum template JSON — you can pick semesters and untick courses next.
	</p>

	<JsonDropzone
		id="{uid}-json"
		label="choose or drop template JSON"
		placeholder={`{"template_name":"My College CSE","semesters":[{"name":"Semester 1","courses":[{"course_code":"CS101","course_name":"Intro to CS","credits":4}]}]}`}
		maxBytes={BACKUP_MAX_BYTES}
		{text}
		{fileName}
		{disabled}
		onchange={handleChange}
	/>

	{#if result.kind === 'error'}
		<p class="ob-error mono" role="alert">{result.message}</p>
	{:else if result.kind === 'backup'}
		<div class="ob-notice">
			<span>
				this is a tracksem backup ({result.semesters} semester{result.semesters === 1 ? '' : 's'}, {result.courses} course{result.courses === 1 ? '' : 's'}), not a curriculum template.
			</span>
			<button type="button" class="ob-link mono" {disabled} onclick={() => onrestoreinstead(text)}>
				restore it instead →
			</button>
		</div>
	{:else if result.kind === 'template'}
		<div class="ob-preview-box">
			<div class="ob-preview-title mono">
				{result.parsed.name ?? result.parsed.branch}
				{#if result.parsed.college}
					<span class="ob-preview-sub">· {result.parsed.college}</span>
				{/if}
			</div>
			<div class="ob-preview-meta mono">
				{result.parsed.semesters.length} semester{result.parsed.semesters.length === 1 ? '' : 's'} · {totalCourses} course{totalCourses === 1 ? '' : 's'}
			</div>
			{#if result.parsed.note}
				<p class="ob-note">{result.parsed.note}</p>
			{/if}
			<button
				type="button"
				class="ob-btn-primary mono"
				{disabled}
				onclick={() => onreview(result.raw, result.parsed)}
			>
				review {result.parsed.semesters.length} semester{result.parsed.semesters.length === 1 ? '' : 's'} →
			</button>
		</div>
	{/if}

	<details class="ob-format">
		<summary class="mono">template format</summary>
		<pre class="ob-code mono">{formatExample}</pre>
	</details>
</div>

<script lang="ts">
	import { formatCredits, type ProgramSummary } from '$lib/onboarding';

	type Props = {
		program: ProgramSummary;
		current?: boolean;
		disabled?: boolean;
		onpick: (branch: string) => void;
	};

	let { program, current = false, disabled = false, onpick }: Props = $props();
	const uid = $props.id();
	const ratio = $derived(program.courses > 0 ? program.templated / program.courses : 0);
</script>

<button
	type="button"
	class={['ob-program', current && 'current']}
	{disabled}
	aria-label="{program.badge} — {program.name}{current ? ' (your programme)' : ''}"
	aria-describedby="{uid}-meta"
	onclick={() => onpick(program.branch)}
>
	<span class="ob-program-top">
		<span class="ob-program-badges">
			<span class="ob-badge mono">{program.badge}</span>
			{#if current}
				<span class="ob-tag ob-tag-accent mono">your programme</span>
			{/if}
		</span>
		<span class="ob-arrow mono" aria-hidden="true">→</span>
	</span>

	<span class="ob-program-name">{program.name}</span>

	<span id="{uid}-meta" class="ob-program-meta mono">
		<span class="ob-program-stats">
			{#if program.courses > 0}
				{program.semesters} sem · {program.courses} courses · {formatCredits(program.credits)} cr
			{:else}
				{program.semesters} sem · no prescribed courses
			{/if}
		</span>
		<span class="ob-richness">
			{#if program.courses > 0}
				<span class="ob-richness-bar" style:--ratio={ratio} aria-hidden="true"></span>
				<span>
					{program.templated > 0
						? `${program.templated} pre-filled breakdown${program.templated === 1 ? '' : 's'}`
						: 'default breakdowns'}
				</span>
			{:else}
				<span>add courses from dashboard</span>
			{/if}
		</span>
	</span>
</button>

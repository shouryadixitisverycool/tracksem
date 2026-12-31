<script lang="ts">
	import {
		LABEL_MAX,
		checkState,
		formatCredits,
		type DraftSemester
	} from '$lib/onboarding';
	import { triState } from './attachments';
	import type { OnboardingWizard } from './wizard.svelte';
	import CourseRow from './CourseRow.svelte';

	type Props = {
		wizard: OnboardingWizard;
		semester: DraftSemester;
	};

	let { wizard, semester }: Props = $props();
	const uid = $props.id();

	const pick = $derived(wizard.selection[semester.key]);
	const check = $derived(checkState(semester, pick));
	const open = $derived(Boolean(wizard.expanded[semester.key]));
	const isOn = $derived(Boolean(pick?.on));
	const ticked = $derived(
		isOn ? semester.courses.filter((c) => Boolean(pick?.courses[c.key])) : []
	);
	const credits = $derived(ticked.reduce((sum, c) => sum + (c.credits ?? 0), 0));
	const isActive = $derived(wizard.activeKey === semester.key);
</script>

<li class={['ob-sem', !isOn && 'off', isActive && 'active']}>
	<div class="ob-sem-head">
		<input
			type="checkbox"
			class="ob-check"
			checked={check === 'checked'}
			{@attach triState(check)}
			onchange={() => wizard.toggleSemester(semester.key)}
			aria-label="include {semester.name}"
		/>
		<button
			type="button"
			class="ob-sem-toggle"
			aria-expanded={open}
			aria-controls={open ? `${uid}-panel` : undefined}
			onclick={() => wizard.toggleExpanded(semester.key)}
		>
			<span class="ob-sem-main">
				<span class="ob-sem-name mono">{semester.name}</span>
				{#if isActive}
					<span class="ob-tag ob-tag-accent mono">active</span>
				{/if}
				{#if semester.existing}
					<span class="ob-tag ob-tag-caution mono">already added</span>
				{/if}
				<span class="ob-sem-label">{pick?.label.trim() || semester.defaultLabel}</span>
			</span>
			<span class="ob-sem-stats mono">
				{#if semester.courses.length > 0}
					{ticked.length}/{semester.courses.length} course{semester.courses.length === 1 ? '' : 's'} · {formatCredits(credits)} cr
				{:else}
					no courses
				{/if}
			</span>
			<span class={['ob-chev mono', open && 'open']} aria-hidden="true">▾</span>
		</button>
	</div>

	{#if open}
		<div id="{uid}-panel" class="ob-sem-panel">
			<div class="ob-sem-label-row">
				<label class="ob-field-label mono" for="{uid}-label">// label</label>
				<input
					id="{uid}-label"
					class="ob-input mono"
					type="text"
					maxlength={LABEL_MAX}
					value={pick?.label ?? semester.defaultLabel}
					disabled={!isOn}
					spellcheck="false"
					oninput={(e) => wizard.setLabel(semester.key, e.currentTarget.value)}
				/>
			</div>

			{#if semester.courses.length === 0}
				<p class="ob-sem-empty mono">
					no prescribed courses — this semester will be created empty; add courses from the dashboard.
				</p>
			{:else}
				{#if isOn && ticked.length === 0}
					<div class="ob-warn">
						<span>no courses selected — this semester will be created empty.</span>
						<button
							type="button"
							class="ob-link mono"
							onclick={() => wizard.excludeSemester(semester.key)}
						>
							leave it out
						</button>
					</div>
				{/if}

				<ul class="ob-course-list" aria-label="{semester.name} courses">
					{#each semester.courses as course (course.key)}
						<li>
							<CourseRow
								{course}
								checked={isOn && Boolean(pick?.courses[course.key])}
								ontoggle={() => wizard.toggleCourse(semester.key, course.key)}
							/>
						</li>
					{/each}
				</ul>

				<div class="ob-sem-actions mono">
					<button
						type="button"
						class="ob-link mono"
						onclick={() => wizard.setAllCourses(semester.key, true)}
					>
						all
					</button>
					<span aria-hidden="true">·</span>
					<button
						type="button"
						class="ob-link mono"
						onclick={() => wizard.setAllCourses(semester.key, false)}
					>
						none
					</button>
				</div>
			{/if}
		</div>
	{/if}
</li>

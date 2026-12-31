<script lang="ts">
	import { formatCredits, type DraftCourse } from '$lib/onboarding';

	type Props = {
		course: DraftCourse;
		checked: boolean;
		ontoggle: () => void;
	};

	let { course, checked, ontoggle }: Props = $props();
</script>

<label class={['ob-course', !checked && 'off']}>
	<input type="checkbox" class="ob-check" {checked} onchange={ontoggle} />
	<span class="ob-dot" style:background={course.color} aria-hidden="true"></span>
	<span class="ob-course-text">
		<span class="ob-course-code mono">{course.code}</span>
		{#if course.title && course.title !== course.code}
			<span class="ob-course-title" title={course.title}>{course.title}</span>
		{/if}
	</span>
	<span class="ob-course-meta mono">
		<span class="ob-credits">{course.credits !== null ? formatCredits(course.credits) : '–'} cr</span>
		<span
			class={['ob-parts', course.parts > 0 && 'rich']}
			title={course.parts > 0
				? 'pre-filled evaluation breakdown'
				: 'quiz / midsem / endsem — set weights later'}
		>
			{course.parts > 0 ? `${course.parts} parts` : 'defaults'}
		</span>
	</span>
</label>

<script lang="ts">
    import { getGrades, computeEffectiveCompPct } from "$lib/stores/grades.svelte";
    import { courseGradeColor, getGradeColor, getLetterGrade, letterCutoffs } from "$lib/grading";
    import type { Course } from "$lib/types";
    import { resolve } from "$app/paths";

    const grades = getGrades();

    interface Props {
        course: Course;
    }
    let { course }: Props = $props();

    const proj = $derived(grades.projectedGrade(course.id));
    const totalWeight = $derived(grades.totalWeight(course.id));
    const cutoffs = $derived(letterCutoffs(course));
    const gradeColor = $derived(courseGradeColor(proj.grade, cutoffs));
    const letter = $derived(getLetterGrade(proj.grade, cutoffs));
    const curved = $derived(grades.curvedGrade(course.id));
</script>

<div class="course-card group">
    <a href={resolve("/course/[id]", { id: course.id })} class="card-link">
    <div class="card-inner" style="--accent: {course.color}">
        <!-- Header -->
        <div class="card-header">
            <div class="course-tag mono">
                {course.name}
            </div>
            {#if !course.hideAbsoluteGrade}
                <div class="grade-badge" style="--g-color: {gradeColor}">
                    <span class="letter mono">{letter}</span>
                </div>
            {/if}
            {#if curved && !course.hideRelativeGrade}
                <div class="grade-badge curved-badge" style="--g-color: {curved.color}" title="relative grade">
                    <span class="letter mono">{curved.letter}</span>
                </div>
            {/if}
        </div>

        <div class="full-name">{course.fullName}</div>

        <!-- Projected grade display -->
        {#if !course.hideAbsoluteGrade}
            <div class="grade-display">
                {#if proj.grade !== null}
                    <span class="grade-num mono" style="color: {gradeColor}"
                        >{proj.grade.toFixed(1)}</span
                    >
                    <span class="grade-suffix">%</span>
                {:else}
                    <span class="grade-empty mono">no scores yet</span>
                {/if}
            </div>
        {:else if !course.hideRelativeGrade && curved}
            <div class="grade-display">
                <span class="grade-num mono" style="color: {curved.color}">
                    P{curved.percentile.toFixed(0)}
                </span>
            </div>
        {/if}
        {#if curved && !course.hideRelativeGrade && curved.coverage < 1}
            <div class="coverage-note mono">relative grade based on {Math.round(curved.coverage * 100)}% of course</div>
        {/if}

        <!-- Component bars -->
        <div class="bars">
            {#each course.components as comp}
                {@const pct = computeEffectiveCompPct(course, comp)}
                {@const width = Math.min(Math.max(pct ?? 0, 0), 100)}
                {@const barColor = getGradeColor(pct)}
                <div class="bar-row">
                    <div class="bar-label mono">{comp.name}</div>
                    <div class="bar-track">
                        <div
                            class="bar-fill"
                            style="width: {width}%; background: {pct !== null
                                ? barColor
                                : 'transparent'}; border: 1px solid {pct !==
                            null
                                ? `color-mix(in oklch, ${barColor} 45%, transparent)`
                                : 'var(--border-subtle)'}"
                        ></div>
                    </div>
                    <div class="bar-weight mono">{comp.weight}%</div>
                </div>
            {/each}
        </div>

        <!-- Footer -->
        <div class="card-footer">
            <span class="graded-count mono text-xs">
                {proj.filled}/{proj.total} graded
            </span>
            {#if totalWeight !== 100}
                <span class="mono text-xs" style="color: var(--tone-warn)"
                    >⚠ {totalWeight}% total</span
                >
            {/if}
        </div>
    </div>
    </a>

</div>

<style>
    .course-card {
        position: relative;
        display: block;
    }

    .card-link {
        text-decoration: none;
        display: block;
    }

    .card-inner {
        --course-ink: color-mix(in oklab, var(--accent, #6b7280) var(--course-ink-mix), oklch(0.18 0.02 265));
        background: var(--bg-surface-raised);
        border: 1px solid var(--border-default);
        border-radius: 10px;
        padding: 1.25rem;
        display: flex;
        flex-direction: column;
        gap: 0.8rem;
        height: 100%;
        position: relative;
        overflow: hidden;
        transition:
            border-color 0.2s,
            transform 0.15s,
            box-shadow 0.2s;
        cursor: pointer;
    }

    .card-inner::before {
        content: "";
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        height: 1px;
        background: linear-gradient(
            90deg,
            transparent,
            var(--accent, #6b7280) 50%,
            transparent
        );
        opacity: 0.65;
    }

    .course-card:hover .card-inner {
        border-color: color-mix(
            in oklch,
            var(--course-ink) 45%,
            transparent
        );
        transform: translateY(-2px);
        box-shadow: var(--shadow-card-hover);
    }

    .card-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 0.35rem;
    }

    .course-tag {
        font-size: 0.7rem;
        font-weight: 700;
        letter-spacing: 0.1em;
        text-transform: uppercase;
        color: var(--course-ink);
        border: 1px solid color-mix(in oklch, var(--course-ink) 35%, transparent);
        background: color-mix(in oklch, var(--course-ink) 8%, transparent);
        border-radius: 4px;
        padding: 0.15rem 0.5rem;
        margin-right: auto;
    }

    .grade-badge {
        width: 36px;
        height: 36px;
        border-radius: 8px;
        background: color-mix(in oklch, var(--g-color) 14%, transparent);
        border: 1px solid color-mix(in oklch, var(--g-color) 38%, transparent);
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .curved-badge {
        position: relative;
    }

    .curved-badge::after {
        content: "";
        position: absolute;
        top: 6px;
        right: 6px;
        width: 4px;
        height: 4px;
        border-radius: 999px;
        background: var(--g-color);
        opacity: 0.75;
        box-shadow: 0 0 8px color-mix(in oklch, var(--g-color) 45%, transparent);
    }

    .letter {
        font-size: 1rem;
        font-weight: 700;
        color: var(--g-color);
    }

    .full-name {
        font-size: 0.75rem;
        color: var(--text-secondary);
        line-height: 1.3;
    }

    .grade-display {
        display: flex;
        align-items: baseline;
        gap: 0.25rem;
    }

    .grade-num {
        font-size: 1.75rem;
        font-weight: 700;
        line-height: 1;
        letter-spacing: -0.02em;
    }

    .grade-suffix {
        font-size: 0.875rem;
        color: var(--text-muted);
    }

    .grade-empty {
        font-size: 0.75rem;
        color: var(--text-faint);
    }

    .coverage-note {
        font-size: 0.6rem;
        color: var(--text-faint);
        margin-top: -0.4rem;
    }

    .bars {
        display: flex;
        flex-direction: column;
        gap: 0.35rem;
    }

    .bar-row {
        display: grid;
        grid-template-columns: 1fr 80px 32px;
        align-items: center;
        gap: 0.5rem;
    }

    .bar-label {
        font-size: 0.65rem;
        color: var(--text-muted);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .bar-track {
        height: 4px;
        background: var(--bg-track);
        border-radius: 2px;
        overflow: hidden;
        position: relative;
    }

    .bar-fill {
        height: 100%;
        border-radius: 2px;
        transition: width 0.4s ease;
    }

    .bar-weight {
        font-size: 0.6rem;
        color: var(--text-faint);
        text-align: right;
    }

    .card-footer {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-top: auto;
        padding-top: 0.5rem;
        border-top: 1px solid var(--border-subtle);
    }

    .graded-count {
        color: color-mix(in oklab, var(--course-ink) 75%, var(--text-muted));
    }
</style>

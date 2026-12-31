<script lang="ts">
    import { untrack } from "svelte";
    import { CUSTOM_TEMPLATE_ID } from "$lib/curriculumTemplate";
    import { PAST_GRADE_LETTERS, type Course, type GradingProfile, type MarkCutoffs, type PastGrades } from "$lib/types";
    import { getGrades } from "$lib/stores/grades.svelte";
    import { LETTERS, LETTER_CUTOFFS, getLetterColor, letterCutoffs } from "$lib/grading";
    import { STANDARD_CURVE_CUTOFFS, getCurvedGradeColor } from "$lib/curveGrading";
    import { curveCutoffs, pastCutoffs } from "$lib/curveCutoffs";
    import NumberField from "$lib/components/NumberField.svelte";
    import TextField from "./TextField.svelte";
    import SetupRow from "./SetupRow.svelte";
    import { fmt } from "./display";

    const grades = getGrades();

    interface Props {
        course: Course;
        ondeleted: () => void;
    }

    let { course, ondeleted }: Props = $props();

    const PALETTE = ["#22d3ee", "#a78bfa", "#f472b6", "#fbbf24", "#4ade80", "#60a5fa", "#fb923c"];
    const swatch = (i: number) => PALETTE[i % PALETTE.length];

    const total = $derived(course.components.reduce((sum, c) => sum + c.weight, 0));
    const balanced = $derived(Math.abs(total - 100) < 0.01);
    const scale = $derived(Math.max(100, total));
    const uid = $props.id();

    // ─── Curve grading ──────────────────────────────────────────────────────────

    const PROFILES: { id: GradingProfile; label: string; hint: string }[] = [
        { id: "lenient", label: "lenient", hint: "Every cutoff moves down 0.25 SD together, so no single grade gets easier on its own." },
        { id: "standard", label: "standard", hint: "The default. Keep this unless you know how the professor grades." },
        { id: "strict", label: "strict", hint: "Every cutoff moves up 0.25 SD together." },
        { id: "past", label: "past data", hint: "Only for a real distribution the professor shared. Cutoffs stay between lenient and strict." },
    ];

    const profile = $derived<GradingProfile>(course.gradingProfile ?? "standard");
    const cutoffs = $derived(curveCutoffs(course));
    const past = $derived(profile === "past" && course.pastGrades ? pastCutoffs(course.pastGrades) : null);
    const clampedCount = $derived(past?.clamped.filter(Boolean).length ?? 0);
    const pastTotal = $derived(PAST_GRADE_LETTERS.reduce((sum, letter) => sum + (course.pastGrades?.shares[letter] ?? 0), 0));
    let pastError = $state<string | null>(null);

    function setShare(letter: (typeof PAST_GRADE_LETTERS)[number], value: number | null) {
        const shares = { ...(course.pastGrades?.shares ?? Object.fromEntries(PAST_GRADE_LETTERS.map((l) => [l, 0]))) } as PastGrades["shares"];
        shares[letter] = value ?? 0;
        const total = PAST_GRADE_LETTERS.reduce((sum, l) => sum + shares[l], 0);
        if (total > 100 + 1e-6) {
            pastError = `that makes ${fmt(total)}%, more than the whole class`;
            return;
        }
        pastError = null;
        grades.setPastGrades(course.id, { shares, source: course.pastGrades?.source ?? "" });
    }

    function setSource(source: string) {
        const shares = course.pastGrades?.shares ?? (Object.fromEntries(PAST_GRADE_LETTERS.map((l) => [l, 0])) as PastGrades["shares"]);
        grades.setPastGrades(course.id, { shares, source });
    }

    // ─── Professor's % cutoffs ──────────────────────────────────────────────────

    type CutoffLetter = (typeof PAST_GRADE_LETTERS)[number];
    const emptyDraft = () => Object.fromEntries(PAST_GRADE_LETTERS.map((l) => [l, null])) as Record<CutoffLetter, number | null>;

    // Unsaved until every letter and the source are filled in and the cutoffs fall from A to D
    let markMode = $state<"default" | "prof">(untrack(() => (course.markCutoffs ? "prof" : "default")));
    let markDraft = $state(untrack(() => ({ ...emptyDraft(), ...(course.markCutoffs?.cutoffs ?? {}) })));
    let markSource = $state(untrack(() => course.markCutoffs?.source ?? ""));
    let markError = $state<string | null>(null);

    // Follow edits from elsewhere (another tab, an agent)
    $effect(() => {
        const saved = course.markCutoffs;
        untrack(() => {
            if (!saved) return;
            markMode = "prof";
            markDraft = { ...saved.cutoffs };
            markSource = saved.source;
            markError = null;
        });
    });

    const markChips = $derived(letterCutoffs(course));

    function markProblem(): string | null {
        let above: { letter: string; min: number } | null = null;
        for (const letter of PAST_GRADE_LETTERS) {
            const min = markDraft[letter];
            if (min === null) return "Fill in every grade, as posted, to save.";
            if (min > 100) return `${letter} can't be above 100%.`;
            if (above && min >= above.min) return `${letter} (${fmt(min)}) has to be lower than ${above.letter} (${fmt(above.min)}).`;
            above = { letter, min };
        }
        if (!markSource.trim()) return "Say where the cutoffs came from to save.";
        return null;
    }

    function saveMarks() {
        markError = markProblem();
        if (markError) return;
        const next: MarkCutoffs = { cutoffs: { ...markDraft } as MarkCutoffs["cutoffs"], source: markSource.trim() };
        if (JSON.stringify(next) === JSON.stringify(course.markCutoffs ?? null)) return;
        grades.setMarkCutoffs(course.id, next);
    }

    function setMarkMode(mode: "default" | "prof") {
        markMode = mode;
        markError = null;
        if (mode === "default" && course.markCutoffs) grades.setMarkCutoffs(course.id, null);
        if (mode === "prof") markError = markProblem();
    }

    // ─── Reorder ────────────────────────────────────────────────────────────────

    let draggingId = $state<string | null>(null);
    let dragOverId = $state<string | null>(null);
    let dragPlacement = $state<"before" | "after">("before");

    function clearDrag() {
        draggingId = null;
        dragOverId = null;
        dragPlacement = "before";
    }

    function handleDragStart(id: string, event: DragEvent) {
        if (course.components.length < 2) {
            event.preventDefault();
            return;
        }
        draggingId = id;
        dragOverId = null;
        if (event.dataTransfer) {
            event.dataTransfer.effectAllowed = "move";
            event.dataTransfer.setData("text/plain", id);
        }
    }

    function handleDragOver(id: string, event: DragEvent) {
        if (!draggingId) return;
        if (draggingId === id) {
            dragOverId = null;
            return;
        }
        event.preventDefault();
        dragOverId = id;
        const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
        dragPlacement = event.clientY < rect.top + rect.height / 2 ? "before" : "after";
        if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
    }

    function handleDragLeave(id: string, event: DragEvent) {
        const row = event.currentTarget as HTMLElement;
        if (!(event.relatedTarget instanceof Node) || !row.contains(event.relatedTarget)) {
            if (dragOverId === id) dragOverId = null;
        }
    }

    function handleDrop(id: string, event: DragEvent) {
        event.preventDefault();
        const draggedId = draggingId;
        const placement = dragPlacement;
        clearDrag();
        if (!draggedId || draggedId === id) return;
        const ids = course.components.map((c) => c.id).filter((cid) => cid !== draggedId);
        const targetIndex = ids.indexOf(id);
        if (targetIndex === -1) return;
        ids.splice(placement === "after" ? targetIndex + 1 : targetIndex, 0, draggedId);
        grades.reorderComponents(course.id, ids);
    }

    function handleReorderKey(id: string, event: KeyboardEvent) {
        if (!["ArrowUp", "ArrowDown"].includes(event.key)) return;
        event.preventDefault();
        const ids = course.components.map((c) => c.id);
        const index = ids.indexOf(id);
        const next = index + (event.key === "ArrowUp" ? -1 : 1);
        if (index < 0 || next < 0 || next >= ids.length) return;
        [ids[index], ids[next]] = [ids[next], ids[index]];
        grades.reorderComponents(course.id, ids);
    }

    // ─── Reset & delete ─────────────────────────────────────────────────────────

    let confirmReset = $state(false);
    let resetting = $state(false);
    let resetError = $state<string | null>(null);
    let deleting = $state(false);

    async function handleReset() {
        resetting = true;
        resetError = null;
        try {
            await grades.resetCourse(course.id);
        } catch (error) {
            resetError = error instanceof Error ? error.message : "reset failed";
        } finally {
            resetting = false;
            confirmReset = false;
        }
    }

    async function handleDelete() {
        if (deleting || !confirm(`Delete ${course.name} and all its marks?`)) return;
        deleting = true;
        try {
            await grades.deleteCourse(course.id);
            ondeleted();
        } catch (error) {
            deleting = false;
            alert(`Could not delete ${course.name}: ${error instanceof Error ? error.message : "unknown error"}`);
        }
    }
</script>

<section class="setup-sec" aria-labelledby="{uid}-course">
    <div class="sec-label mono"><span id="{uid}-course">Course</span></div>
    <div class="course-fields mono">
        <label class="field-col wide">
            full name
            <TextField
                class="text-input mono"
                ariaLabel="full name"
                value={course.fullName}
                onCommit={(v) => grades.setCourseName(course.id, "fullName", v)}
            />
        </label>
        <label class="field-col">
            code
            <TextField class="text-input mono" ariaLabel="course code" value={course.name} onCommit={(v) => grades.setCourseName(course.id, "name", v)} />
        </label>
        <label class="field-col" for="{uid}-credits">
            credits
            <NumberField
                id="{uid}-credits"
                class="num-input mono"
                max={40}
                placeholder="?"
                value={course.credits}
                onCommit={(v) => grades.setCredits(course.id, v)}
            />
        </label>
        <label class="field-col" for="{uid}-size" title="Used to estimate how far above the average the topper sits">
            class size
            <NumberField
                id="{uid}-size"
                class="num-input mono"
                integer
                exclusiveMin
                placeholder="?"
                value={course.classSize}
                onCommit={(v) => grades.setClassSize(course.id, v)}
            />
        </label>
    </div>
    <div class="course-toggles mono">
        <span class="dim">on the dashboard, show</span>
        <label>
            <input
                type="checkbox"
                checked={!course.hideAbsoluteGrade}
                onchange={(e) => grades.setGradeVisibility(course.id, "hideAbsoluteGrade", !e.currentTarget.checked)}
            />
            % grade
        </label>
        <label>
            <input
                type="checkbox"
                checked={!course.hideRelativeGrade}
                onchange={(e) => grades.setGradeVisibility(course.id, "hideRelativeGrade", !e.currentTarget.checked)}
            />
            curve grade
        </label>
        <label class="official" title="Final grade once released; overrides predictions in SGPA / CGPA">
            <span class="dim">official grade</span>
            <select
                class="select mono"
                value={course.officialGrade ?? ""}
                onchange={(e) => grades.setOfficialGrade(course.id, e.currentTarget.value || null)}
            >
                <option value="">not released</option>
                {#each LETTERS as letter (letter)}
                    <option value={letter}>{letter}</option>
                {/each}
            </select>
        </label>
    </div>
    <div class="grading-row mono">
        <span class="dim">curve grading</span>
        <span class="seg" role="group" aria-label="how the professor curves">
            {#each PROFILES as option (option.id)}
                <button class:on={profile === option.id} aria-pressed={profile === option.id} onclick={() => grades.setGradingProfile(course.id, option.id)}>
                    {option.label}
                </button>
            {/each}
        </span>
        <span class="dim">cutoffs</span>
        <div class="cutoffs">
            {#each cutoffs as cutoff, i (cutoff.letter)}
                {@const standard = STANDARD_CURVE_CUTOFFS[i].percentile}
                <span class="cut" class:moved={cutoff.percentile !== standard} class:clamped={past?.clamped[i]}>
                    <b style="color: {getCurvedGradeColor(cutoff.letter)}">{cutoff.letter}</b> ≥ P{fmt(cutoff.percentile)}
                    {#if cutoff.percentile !== standard}<s class="dim">P{standard}</s>{/if}
                </span>
            {/each}
        </div>
        {#if profile === "past"}
            <div class="past">
                <span class="dim">% of the class that got each grade last time{pastTotal < 100 ? ` (the other ${fmt(100 - pastTotal)}% got F)` : ""}</span>
                <div class="past-shares">
                    {#each PAST_GRADE_LETTERS as letter (letter)}
                        <label class="field-col" for="{uid}-share-{letter}">
                            <span style="color: {getCurvedGradeColor(letter)}">{letter}</span>
                            <NumberField
                                id="{uid}-share-{letter}"
                                class="num-input mono"
                                max={100}
                                placeholder="0"
                                value={course.pastGrades?.shares[letter] ?? null}
                                onCommit={(v) => setShare(letter, v)}
                            />
                        </label>
                    {/each}
                </div>
                <label class="past-source">
                    <span class="dim">source</span>
                    <TextField class="text-input mono" ariaLabel="source of the past distribution" value={course.pastGrades?.source ?? ""} onCommit={setSource} />
                </label>
                {#if pastError}
                    <span class="error" role="alert">{pastError}</span>
                {:else if !course.pastGrades}
                    <span class="warn">Enter last offering's grade split. Until then the standard cutoffs apply.</span>
                {:else if clampedCount > 0}
                    <span class="warn">
                        {clampedCount} cutoff{clampedCount === 1 ? "" : "s"} fell outside the lenient to strict range and {clampedCount === 1 ? "was" : "were"} pulled back
                        (outlined in orange).
                    </span>
                {/if}
            </div>
        {/if}
        <span class="hint dim">{PROFILES.find((option) => option.id === profile)?.hint}</span>
    </div>
    <div class="grading-row mono">
        <span class="dim">% grade cutoffs</span>
        <span class="seg" role="group" aria-label="cutoffs for the % grade">
            <button class:on={markMode === "default"} aria-pressed={markMode === "default"} onclick={() => setMarkMode("default")}>tracksem scale</button>
            <button class:on={markMode === "prof"} aria-pressed={markMode === "prof"} onclick={() => setMarkMode("prof")}>prof's cutoffs</button>
        </span>
        <span class="dim">cutoffs</span>
        <div class="cutoffs">
            {#each markChips as cutoff, i (cutoff.letter)}
                {@const standard = LETTER_CUTOFFS[i].min}
                <span class="cut" class:moved={cutoff.min !== standard}>
                    <b style="color: {getLetterColor(cutoff.letter)}">{cutoff.letter}</b> ≥ {fmt(cutoff.min)}%
                    {#if cutoff.min !== standard}<s class="dim">{standard}%</s>{/if}
                </span>
            {/each}
        </div>
        {#if markMode === "prof"}
            <div class="past">
                <span class="dim">minimum course % for each grade, as posted</span>
                <div class="past-shares">
                    {#each PAST_GRADE_LETTERS as letter (letter)}
                        <label class="field-col" for="{uid}-mark-{letter}">
                            <span style="color: {getLetterColor(letter)}">{letter}</span>
                            <NumberField
                                id="{uid}-mark-{letter}"
                                class="num-input mono"
                                max={100}
                                placeholder="?"
                                value={markDraft[letter]}
                                onCommit={(v) => {
                                    markDraft[letter] = v;
                                    saveMarks();
                                }}
                            />
                        </label>
                    {/each}
                </div>
                <label class="past-source">
                    <span class="dim">source</span>
                    <input
                        type="text"
                        class="text-input mono"
                        maxlength="120"
                        placeholder="e.g. Moodle announcement"
                        aria-label="where the cutoffs came from"
                        bind:value={markSource}
                        onblur={saveMarks}
                        onkeydown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                    />
                </label>
                {#if markError}
                    <span class="warn" role="status">{markError}</span>
                {/if}
            </div>
            <span class="hint dim">Copy the table exactly as the professor posted it. Only the % grade uses it, and SGPA uses that % grade for this course.</span>
        {:else}
            <span class="hint dim">The default scale. Switch only if the professor has published mark cutoffs.</span>
        {/if}
    </div>
</section>

<section class="setup-sec" aria-labelledby="{uid}-components">
    <div class="sec-label mono">
        <span id="{uid}-components">Components &amp; weights</span>
        <span class="lower" class:ok={balanced} class:warn={!balanced}>
            {#if balanced}
                ✓ adds up to 100%
            {:else}
                total {fmt(total)}% · {total < 100 ? `${fmt(100 - total)}% unassigned` : `${fmt(total - 100)}% over`}
            {/if}
        </span>
    </div>
    <div class="weight-bar mono" aria-hidden="true">
        {#each course.components as comp, i (comp.id)}
            {#if comp.weight > 0}
                <div style="flex-basis: calc({(comp.weight / scale) * 100}% - 2px); background: {swatch(i)}">
                    {comp.weight / scale >= 0.08 ? `${comp.name.split(" ")[0]} ${fmt(comp.weight)}` : ""}
                </div>
            {/if}
        {/each}
        {#if total < 100}
            <div class="gap" style="flex: 1">{fmt(100 - total)}%</div>
        {/if}
    </div>

    {#each course.components as comp, i (comp.id)}
        <SetupRow
            {course}
            {comp}
            swatch={swatch(i)}
            dragging={draggingId === comp.id}
            dropPlacement={dragOverId === comp.id ? dragPlacement : null}
            ondragstart={(event) => handleDragStart(comp.id, event)}
            ondragend={clearDrag}
            ondragover={(event) => handleDragOver(comp.id, event)}
            ondragleave={(event) => handleDragLeave(comp.id, event)}
            ondrop={(event) => handleDrop(comp.id, event)}
            onreorderkey={(event) => handleReorderKey(comp.id, event)}
        />
    {/each}

    <div class="setup-foot mono">
        <button class="link" onclick={() => grades.addComponent(course.id)}>+ add component</button>
        <span class="dim">"scaled from" means this item's marks are a scaled copy of another item</span>
    </div>
</section>

<div class="danger-zone mono">
    {#if confirmReset}
        <span class="warn">Replace every component with the {course.name} template? Marks are lost.</span>
        <button class="btn danger" disabled={resetting} onclick={handleReset}>{resetting ? "resetting…" : "yes, reset"}</button>
        <button class="btn" onclick={() => (confirmReset = false)}>cancel</button>
    {:else}
        {#if course.templateId !== CUSTOM_TEMPLATE_ID}
            <button
                class="link muted"
                onclick={() => {
                    resetError = null;
                    confirmReset = true;
                }}>reset to the {course.name} template…</button
            >
        {/if}
        <button class="link danger" disabled={deleting} onclick={handleDelete}>{deleting ? "deleting…" : "delete course…"}</button>
        {#if resetError}<span class="error" role="alert">{resetError}</span>{/if}
    {/if}
</div>

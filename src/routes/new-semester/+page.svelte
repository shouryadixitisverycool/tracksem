<script lang="ts">
    import { goto } from "$app/navigation";
    import { resolve } from "$app/paths";
    import { page } from "$app/state";
    import { getGrades } from "$lib/stores/grades.svelte";
    import {
        BRANCHES,
        findTemplate,
        getBranchInfo,
        getCourses,
        getSemesters
    } from "$lib/data/courses";
    import {
        TEMPLATE_LIMITS,
        parseCurriculumTemplate,
        type ParsedCurriculumTemplate
    } from "$lib/curriculumTemplate";

    const grades = getGrades();

    const isFirstSemester = $derived(grades.semesters.length === 0);
    const ugBranches = BRANCHES.filter((b) => getBranchInfo(b)?.group !== "pg");
    const pgBranches = BRANCHES.filter((b) => getBranchInfo(b)?.group === "pg");

    type Mode = "catalog" | "template";
    let mode = $state<Mode>(page.url.searchParams.get("mode") === "template" ? "template" : "catalog");

    // ─── Catalog setup ───────────────────────────────────────────────────────────

    let selectedBranch = $state("");
    let selectedSemester = $state("");
    let semesterLabel = $state("");
    let seeding = $state(false);
    let startError = $state<string | null>(null);

    const selectedBranchInfo = $derived(selectedBranch ? getBranchInfo(selectedBranch) : undefined);
    const availableSemesters = $derived(selectedBranch ? getSemesters(selectedBranch) : []);
    const previewCourses = $derived(
        selectedBranch && selectedSemester
            ? getCourses(selectedBranch, selectedSemester).map((course) => ({
                  ...course,
                  templateParts: findTemplate(course.id)?.components.length ?? 0
              }))
            : []
    );

    // Auto-generate label when branch/semester change
    $effect(() => {
        if (selectedBranch && selectedSemester) {
            semesterLabel = `${selectedBranch} · ${selectedSemester}`;
        } else if (selectedBranch) {
            semesterLabel = selectedBranch;
        } else {
            semesterLabel = "";
        }
    });

    async function handleStart() {
        if (!selectedBranch || !selectedSemester || seeding) return;
        seeding = true;
        startError = null;
        const label = (semesterLabel.trim() || `${selectedBranch} · ${selectedSemester}`).slice(0, 100);
        try {
            await grades.createSemester(label, selectedBranch, selectedSemester, true);
            goto(resolve("/"));
        } catch (error) {
            startError = error instanceof Error ? error.message : "could not create the semester";
        } finally {
            seeding = false;
        }
    }

    // ─── Custom template import ──────────────────────────────────────────────────

    let templateText = $state("");
    let templateFileName = $state<string | null>(null);
    let templateRawJson = $state<unknown>(null);
    let parsedTemplate = $state<ParsedCurriculumTemplate | null>(null);
    let templateParseError = $state<string | null>(null);
    let selectedTemplateSem = $state<string>("all");
    let templateLabel = $state("");
    let importingTemplate = $state(false);
    let templateImportError = $state<string | null>(null);

    function parseTemplateInput(raw: string, fileName: string | null = null) {
        templateText = raw;
        templateFileName = fileName;
        templateImportError = null;

        const trimmed = raw.trim();
        if (!trimmed) {
            templateRawJson = null;
            parsedTemplate = null;
            templateParseError = null;
            return;
        }

        const bytes = new TextEncoder().encode(raw).length;
        if (bytes > TEMPLATE_LIMITS.maxBytes) {
            templateRawJson = null;
            parsedTemplate = null;
            templateParseError = "template file is too large (max 500 KB)";
            return;
        }

        let jsonPayload: unknown;
        try {
            jsonPayload = JSON.parse(trimmed);
        } catch {
            templateRawJson = null;
            parsedTemplate = null;
            templateParseError = "invalid JSON — check syntax and try again";
            return;
        }

        const result = parseCurriculumTemplate(jsonPayload);
        if (!result.ok) {
            templateRawJson = null;
            parsedTemplate = null;
            templateParseError = result.error;
            return;
        }

        templateRawJson = jsonPayload;
        parsedTemplate = result.template;
        templateParseError = null;
        selectedTemplateSem = result.template.semesters.length === 1 ? "0" : "all";
        templateLabel = result.template.semesters[0]?.label ?? "";
    }

    async function handleTemplateFile(event: Event) {
        const input = event.currentTarget as HTMLInputElement;
        const file = input.files?.[0];
        input.value = "";
        if (!file) return;
        if (file.size > TEMPLATE_LIMITS.maxBytes) {
            templateText = "";
            templateRawJson = null;
            parsedTemplate = null;
            templateFileName = file.name;
            templateImportError = null;
            templateParseError = "template file is too large (max 500 KB)";
            return;
        }
        parseTemplateInput(await file.text(), file.name);
    }

    function handleTemplateSemChange() {
        if (!parsedTemplate || selectedTemplateSem === "all") return;
        const idx = Number(selectedTemplateSem);
        const sem = parsedTemplate.semesters[idx];
        if (sem) templateLabel = sem.label;
    }

    const activeTemplateSem = $derived(
        parsedTemplate && selectedTemplateSem !== "all"
            ? parsedTemplate.semesters[Number(selectedTemplateSem)] ?? null
            : null
    );

    const templateTotalCourses = $derived(
        parsedTemplate
            ? parsedTemplate.semesters.reduce((sum, sem) => sum + sem.courses.length, 0)
            : 0
    );

    async function handleTemplateImport() {
        if (!parsedTemplate || templateRawJson === null || importingTemplate) return;
        importingTemplate = true;
        templateImportError = null;
        try {
            const isSingle = selectedTemplateSem !== "all";
            const semesterIndices = isSingle ? [Number(selectedTemplateSem)] : undefined;
            const labelOverride =
                isSingle && templateLabel.trim()
                    ? templateLabel.trim().slice(0, 100)
                    : undefined;
            await grades.importTemplate(templateRawJson, {
                semesterIndices,
                labelOverride,
                activate: true
            });
            goto(resolve("/"));
        } catch (error) {
            templateImportError = error instanceof Error ? error.message : "template import failed";
        } finally {
            importingTemplate = false;
        }
    }
</script>

<div class="page">
    <header class="header">
        <div class="header-inner">
            <div class="brand">
                <div class="brand-icon mono">&gt;_</div>
                <div>
                    <div class="brand-title mono">tracksem</div>
                    <div class="brand-sub">new semester</div>
                </div>
            </div>
            {#if !isFirstSemester}
                <a href={resolve("/")} class="cancel-link mono">← back</a>
            {/if}
        </div>
    </header>

    <main class="main">
        <div class="onboard-wrap">
            <div class="onboard-card">
                <div class="onboard-header mono">// new semester</div>

                <div class="mode-tabs mono" role="tablist" aria-label="Setup mode">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={mode === "catalog"}
                        class={mode === "catalog" ? "mode-tab active" : "mode-tab"}
                        onclick={() => (mode = "catalog")}
                    >
                        from catalog
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={mode === "template"}
                        class={mode === "template" ? "mode-tab active" : "mode-tab"}
                        onclick={() => (mode = "template")}
                    >
                        import template
                    </button>
                </div>

                {#if mode === "catalog"}
                    <div class="onboard-sub">
                        {#if isFirstSemester}
                            select your branch and semester to get started
                        {:else}
                            set up a new semester — your previous semesters are still accessible from the header
                        {/if}
                    </div>

                    <select
                        class="onboard-select mono"
                        aria-label="Branch"
                        bind:value={selectedBranch}
                        onchange={() => { selectedSemester = ""; startError = null; }}
                    >
                        <option value="">select branch</option>
                        <optgroup label="B.Tech / Dual Degree">
                            {#each ugBranches as branch}
                                <option value={branch}>{getBranchInfo(branch)?.label ?? branch}</option>
                            {/each}
                        </optgroup>
                        <optgroup label="Postgraduate">
                            {#each pgBranches as branch}
                                <option value={branch}>{getBranchInfo(branch)?.label ?? branch}</option>
                            {/each}
                        </optgroup>
                    </select>

                    {#if selectedBranchInfo?.note}
                        <div class="branch-note">{selectedBranchInfo.note}</div>
                    {/if}

                    {#if selectedBranch}
                        <select
                            class="onboard-select mono"
                            aria-label="Semester"
                            bind:value={selectedSemester}
                            onchange={() => { startError = null; }}
                        >
                            <option value="">select semester</option>
                            {#each availableSemesters as sem}
                                <option value={sem}>{sem}</option>
                            {/each}
                        </select>
                    {/if}

                    {#if selectedBranch && selectedSemester}
                        <div class="label-row">
                            <label class="label-text mono" for="sem-label">// semester label</label>
                            <input
                                id="sem-label"
                                class="label-input mono"
                                type="text"
                                placeholder="e.g. Monsoon 2025"
                                bind:value={semesterLabel}
                                spellcheck="false"
                            />
                            <div class="label-hint mono">auto-generated — rename it to something memorable</div>
                        </div>

                        {#if previewCourses.length > 0}
                            <div class="onboard-preview">
                                <div class="onboard-preview-label mono">// courses to add ({previewCourses.length})</div>
                                {#each previewCourses as c}
                                    <div class="onboard-preview-item">
                                        <span class="onboard-dot" style="background: {c.color}"></span>
                                        <span class="mono">{c.name}</span>
                                        <span class="onboard-full">{c.fullName}</span>
                                        {#if c.credits !== null && c.credits !== undefined}
                                            <span class="onboard-credits mono">{c.credits} cr</span>
                                        {/if}
                                        {#if c.templateParts > 0}
                                            <span class="onboard-comp-count mono">{c.templateParts} parts</span>
                                        {:else}
                                            <span class="onboard-comp-count mono">defaults</span>
                                        {/if}
                                    </div>
                                {/each}
                            </div>
                        {:else}
                            <div class="empty-preview mono">
                                no prescribed courses — create this semester and add your own courses from the dashboard
                            </div>
                        {/if}

                        <button
                            class="onboard-btn mono"
                            disabled={seeding || !semesterLabel.trim()}
                            onclick={handleStart}
                        >
                            {seeding ? "setting up..." : "start semester"}
                        </button>
                        {#if startError}
                            <div class="start-error mono" role="alert">{startError}</div>
                        {/if}
                    {/if}
                {:else}
                    <div class="onboard-sub">
                        import a custom curriculum template JSON (GradeVault or tracksem format) for any college or programme — existing semesters are never overwritten
                    </div>

                    <div class="template-upload-row">
                        <label class="file-btn mono">
                            {templateFileName ? `file: ${templateFileName}` : "choose JSON file"}
                            <input
                                class="visually-hidden"
                                type="file"
                                accept="application/json,.json"
                                disabled={importingTemplate}
                                onchange={handleTemplateFile}
                            />
                        </label>
                        {#if templateText}
                            <button
                                type="button"
                                class="clear-btn mono"
                                disabled={importingTemplate}
                                onclick={() => parseTemplateInput("")}
                            >
                                clear
                            </button>
                        {/if}
                    </div>

                    <div class="label-row">
                        <label class="label-text mono" for="template-json">// or paste template JSON</label>
                        <textarea
                            id="template-json"
                            class="template-textarea mono"
                            rows="5"
                            placeholder={`{"template_name":"My College CSE","semesters":[{"name":"Semester 1","courses":[{"course_code":"CS101","course_name":"Intro to CS","credits":4}]}]}`}
                            value={templateText}
                            oninput={(e) => parseTemplateInput((e.currentTarget as HTMLTextAreaElement).value, null)}
                            spellcheck="false"
                        ></textarea>
                    </div>

                    {#if templateParseError}
                        <div class="start-error mono" role="alert">{templateParseError}</div>
                    {/if}

                    {#if parsedTemplate}
                        <div class="template-meta">
                            <div class="template-meta-title mono">
                                {parsedTemplate.name ?? parsedTemplate.branch}
                                {#if parsedTemplate.college}
                                    <span class="template-college">· {parsedTemplate.college}</span>
                                {/if}
                            </div>
                            <div class="template-meta-sub mono">
                                {parsedTemplate.semesters.length} semester{parsedTemplate.semesters.length === 1 ? "" : "s"} · {templateTotalCourses} course{templateTotalCourses === 1 ? "" : "s"}
                            </div>
                            {#if parsedTemplate.note}
                                <div class="branch-note">{parsedTemplate.note}</div>
                            {/if}
                        </div>

                        {#if parsedTemplate.semesters.length > 1}
                            <select
                                class="onboard-select mono"
                                aria-label="Semesters to import"
                                bind:value={selectedTemplateSem}
                                onchange={handleTemplateSemChange}
                            >
                                <option value="all">
                                    import all {parsedTemplate.semesters.length} semesters ({templateTotalCourses} courses)
                                </option>
                                {#each parsedTemplate.semesters as sem, idx}
                                    <option value={String(idx)}>
                                        {sem.name} ({sem.courses.length} course{sem.courses.length === 1 ? "" : "s"})
                                    </option>
                                {/each}
                            </select>
                        {/if}

                        {#if activeTemplateSem}
                            <div class="label-row">
                                <label class="label-text mono" for="template-sem-label">// semester label</label>
                                <input
                                    id="template-sem-label"
                                    class="label-input mono"
                                    type="text"
                                    bind:value={templateLabel}
                                    spellcheck="false"
                                />
                            </div>

                            {#if activeTemplateSem.courses.length > 0}
                                <div class="onboard-preview">
                                    <div class="onboard-preview-label mono">
                                        // courses to add ({activeTemplateSem.courses.length})
                                    </div>
                                    {#each activeTemplateSem.courses as c}
                                        <div class="onboard-preview-item">
                                            <span class="onboard-dot" style="background: {c.color}"></span>
                                            <span class="mono">{c.code}</span>
                                            {#if c.name !== c.code}
                                                <span class="onboard-full">{c.name}</span>
                                            {:else}
                                                <span class="onboard-full"></span>
                                            {/if}
                                            {#if c.credits !== null}
                                                <span class="onboard-credits mono">{c.credits} cr</span>
                                            {/if}
                                            <span class="onboard-comp-count mono">
                                                {#if c.components === undefined}
                                                    defaults
                                                {:else if c.components.length === 0}
                                                    0 parts
                                                {:else}
                                                    {c.components.length} parts
                                                {/if}
                                            </span>
                                        </div>
                                    {/each}
                                </div>
                            {:else}
                                <div class="empty-preview mono">
                                    empty semester — you can add courses after importing
                                </div>
                            {/if}
                        {:else}
                            <div class="onboard-preview">
                                <div class="onboard-preview-label mono">
                                    // semesters to create ({parsedTemplate.semesters.length})
                                </div>
                                {#each parsedTemplate.semesters as sem}
                                    <div class="onboard-preview-item">
                                        <span class="mono">{sem.name}</span>
                                        <span class="onboard-full">{sem.label}</span>
                                        <span class="onboard-comp-count mono">
                                            {sem.courses.length} course{sem.courses.length === 1 ? "" : "s"}
                                        </span>
                                    </div>
                                {/each}
                            </div>
                        {/if}

                        <button
                            class="onboard-btn mono"
                            disabled={importingTemplate || (activeTemplateSem !== null && !templateLabel.trim())}
                            onclick={handleTemplateImport}
                        >
                            {#if importingTemplate}
                                importing...
                            {:else if selectedTemplateSem === "all"}
                                import {parsedTemplate.semesters.length} semesters
                            {:else}
                                import semester
                            {/if}
                        </button>
                        {#if templateImportError}
                            <div class="start-error mono" role="alert">{templateImportError}</div>
                        {/if}
                    {/if}
                {/if}
            </div>
        </div>
    </main>
</div>

<style>
    .page {
        min-height: 100vh;
        display: flex;
        flex-direction: column;
    }

    .header {
        border-bottom: 1px solid oklch(1 0 0 / 7%);
        padding: 1.25rem 2rem;
        position: sticky;
        top: 0;
        background: oklch(0.08 0.02 265 / 90%);
        backdrop-filter: blur(12px);
        z-index: 50;
    }

    .header-inner {
        max-width: 1200px;
        margin: 0 auto;
        display: flex;
        justify-content: space-between;
        align-items: center;
    }

    .brand {
        display: flex;
        align-items: center;
        gap: 0.75rem;
    }

    .brand-icon {
        font-size: 1.5rem;
        color: #22d3ee;
        line-height: 1;
    }

    .brand-title {
        font-size: 1.1rem;
        font-weight: 700;
        color: oklch(0.95 0.01 265);
        letter-spacing: -0.02em;
    }

    .brand-sub {
        font-size: 0.7rem;
        color: oklch(0.5 0.02 265);
        margin-top: 1px;
    }

    .cancel-link {
        font-size: 0.7rem;
        color: oklch(0.45 0.02 265);
        text-decoration: none;
        letter-spacing: 0.04em;
        transition: color 0.15s ease;
    }

    .cancel-link:hover {
        color: oklch(0.75 0.02 265);
    }

    .main {
        flex: 1;
        max-width: 1200px;
        width: 100%;
        margin: 0 auto;
        padding: 2rem;
    }

    .onboard-wrap {
        display: flex;
        align-items: center;
        justify-content: center;
        min-height: 50vh;
    }

    .onboard-card {
        width: min(520px, 100%);
        background: oklch(0.12 0.02 265);
        border: 1px solid oklch(1 0 0 / 12%);
        border-radius: 12px;
        padding: 1.5rem;
        display: flex;
        flex-direction: column;
        gap: 0.8rem;
        box-shadow: 0 20px 60px oklch(0 0 0 / 40%);
    }

    .onboard-header {
        font-size: 0.75rem;
        letter-spacing: 0.08em;
        color: oklch(0.6 0.02 265);
        text-transform: uppercase;
    }

    .mode-tabs {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.35rem;
        padding: 0.25rem;
        background: oklch(1 0 0 / 3%);
        border: 1px solid oklch(1 0 0 / 8%);
        border-radius: 8px;
    }

    .mode-tab {
        background: none;
        border: 1px solid transparent;
        border-radius: 6px;
        padding: 0.4rem 0.6rem;
        font-size: 0.68rem;
        color: oklch(0.55 0.02 265);
        cursor: pointer;
        transition: all 0.15s ease;
    }

    .mode-tab:hover {
        color: oklch(0.85 0.01 265);
    }

    .mode-tab.active {
        color: oklch(0.95 0.01 265);
        background: oklch(1 0 0 / 6%);
        border-color: #22d3ee44;
    }

    .onboard-sub {
        font-size: 0.72rem;
        color: oklch(0.45 0.02 265);
        line-height: 1.5;
    }

    .branch-note {
        font-size: 0.68rem;
        color: oklch(0.65 0.02 265);
        background: oklch(1 0 0 / 3%);
        border-left: 2px solid #22d3ee66;
        padding: 0.45rem 0.65rem;
        border-radius: 0 4px 4px 0;
        line-height: 1.45;
    }

    .onboard-select {
        background: oklch(1 0 0 / 4%);
        border: 1px solid oklch(1 0 0 / 10%);
        border-radius: 6px;
        padding: 0.45rem 0.6rem;
        color: oklch(0.9 0.01 265);
        font-size: 0.75rem;
        outline: none;
        cursor: pointer;
        appearance: none;
    }

    .onboard-select:focus {
        border-color: oklch(1 0 0 / 20%);
        box-shadow: 0 0 0 1px oklch(1 0 0 / 10%);
    }

    .label-row {
        display: flex;
        flex-direction: column;
        gap: 0.35rem;
    }

    .label-text {
        font-size: 0.62rem;
        color: oklch(0.4 0.02 265);
        letter-spacing: 0.06em;
        text-transform: uppercase;
    }

    .label-input,
    .template-textarea {
        background: oklch(1 0 0 / 4%);
        border: 1px solid oklch(1 0 0 / 10%);
        border-radius: 6px;
        padding: 0.45rem 0.6rem;
        color: oklch(0.9 0.01 265);
        font-size: 0.75rem;
        outline: none;
        transition: border-color 0.15s ease;
    }

    .template-textarea {
        resize: vertical;
        min-height: 5.5rem;
        line-height: 1.45;
        font-size: 0.68rem;
    }

    .label-input:focus,
    .template-textarea:focus {
        border-color: #22d3ee44;
    }

    .label-hint {
        font-size: 0.6rem;
        color: oklch(0.35 0.02 265);
    }

    .template-upload-row {
        display: flex;
        align-items: center;
        gap: 0.5rem;
    }

    .file-btn {
        flex: 1;
        text-align: center;
        font-size: 0.72rem;
        background: oklch(1 0 0 / 4%);
        border: 1px dashed oklch(1 0 0 / 18%);
        border-radius: 6px;
        color: oklch(0.75 0.02 265);
        padding: 0.5rem 0.75rem;
        cursor: pointer;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        transition: all 0.15s ease;
    }

    .file-btn:hover {
        color: oklch(0.92 0.01 265);
        border-color: #22d3ee66;
        background: #22d3ee10;
    }

    .clear-btn {
        font-size: 0.68rem;
        background: none;
        border: 1px solid oklch(1 0 0 / 12%);
        border-radius: 6px;
        color: oklch(0.55 0.02 265);
        padding: 0.5rem 0.65rem;
        cursor: pointer;
    }

    .clear-btn:hover:enabled {
        color: oklch(0.85 0.01 265);
        border-color: oklch(1 0 0 / 24%);
    }

    .visually-hidden {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
    }

    .template-meta {
        display: flex;
        flex-direction: column;
        gap: 0.3rem;
        padding: 0.55rem 0.7rem;
        background: oklch(1 0 0 / 3%);
        border: 1px solid oklch(1 0 0 / 8%);
        border-radius: 6px;
    }

    .template-meta-title {
        font-size: 0.75rem;
        color: oklch(0.9 0.01 265);
    }

    .template-college {
        color: oklch(0.55 0.02 265);
    }

    .template-meta-sub {
        font-size: 0.64rem;
        color: oklch(0.5 0.02 265);
    }

    .onboard-preview {
        display: flex;
        flex-direction: column;
        gap: 0.4rem;
        padding: 0.4rem 0;
        max-height: 260px;
        overflow-y: auto;
    }

    .onboard-preview-label {
        font-size: 0.65rem;
        color: oklch(0.4 0.02 265);
        letter-spacing: 0.05em;
        margin-bottom: 0.2rem;
    }

    .onboard-preview-item {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        font-size: 0.72rem;
        color: oklch(0.8 0.01 265);
        padding: 0.3rem 0.5rem;
        background: oklch(1 0 0 / 3%);
        border-radius: 4px;
    }

    .onboard-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        flex-shrink: 0;
    }

    .onboard-full {
        color: oklch(0.5 0.02 265);
        font-size: 0.65rem;
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .onboard-credits {
        font-size: 0.6rem;
        color: oklch(0.6 0.02 265);
        flex-shrink: 0;
    }

    .onboard-comp-count {
        font-size: 0.6rem;
        color: oklch(0.4 0.02 265);
        flex-shrink: 0;
    }

    .empty-preview {
        font-size: 0.68rem;
        color: oklch(0.55 0.02 265);
        padding: 0.6rem 0.7rem;
        background: oklch(1 0 0 / 3%);
        border-radius: 6px;
        line-height: 1.45;
    }

    .onboard-btn {
        font-size: 0.72rem;
        background: none;
        border: 1px solid oklch(1 0 0 / 12%);
        border-radius: 6px;
        color: oklch(0.6 0.02 265);
        padding: 0.5rem 0.6rem;
        cursor: pointer;
        transition: all 0.15s ease;
    }

    .onboard-btn:hover:enabled {
        color: oklch(0.9 0.01 265);
        border-color: #22d3ee66;
        background: #22d3ee18;
    }

    .onboard-btn:disabled {
        opacity: 0.5;
        cursor: not-allowed;
    }

    .start-error {
        font-size: 0.65rem;
        color: #f87171;
    }

    @media (max-width: 768px) {
        .onboard-select,
        .label-input,
        .template-textarea { font-size: 16px; }

        .header { padding: 0.875rem 1rem; }
        .main { padding: 1.25rem 0.75rem; }
    }

    @media (max-width: 480px) {
        .header { padding: 0.75rem 0.65rem; }
        .main { padding: 1rem 0.5rem; }
    }
</style>

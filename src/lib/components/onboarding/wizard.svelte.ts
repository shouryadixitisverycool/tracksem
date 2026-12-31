import type { SemesterMeta } from '$lib/types';
import type { ParsedCurriculumTemplate } from '$lib/curriculumTemplate';
import { ApiError, UnknownOutcomeError, generateId, type GradesStore } from '$lib/stores/grades.svelte';
import {
	applyRange,
	buildBatchRequest,
	catalogDraft,
	clearAll,
	defaultCurrentKey,
	defaultExpanded,
	ensureOn,
	excludeSemester,
	initialSelection,
	pickedSemesters,
	resolveActiveKey,
	selectAll,
	setAllCourses,
	setLabel,
	suggestNextSemester,
	summarize,
	templateDraft,
	toggleCourse,
	toggleSemester,
	type Draft,
	type NextSemesterSuggestion,
	type RangeMode,
	type Selection
} from '$lib/onboarding';

export function describeCreateError(error: unknown): string {
	const root = error instanceof UnknownOutcomeError ? error.causeError : error;
	if (root instanceof TypeError) {
		return "couldn't reach the server — check your connection and try again";
	}
	if (root instanceof ApiError) {
		if (root.status === 413) return 'the template is too large for the server to accept';
		return root.message;
	}
	return 'something went wrong';
}

export class OnboardingWizard {
	readonly firstRun: boolean;
	readonly existing: SemesterMeta[];
	readonly suggestion: NextSemesterSuggestion | null;

	draft = $state.raw<Draft | null>(null);
	selection = $state.raw<Selection>({});
	expanded = $state.raw<Record<string, boolean>>({});
	currentKey = $state<string | null>(null);
	range = $state<RangeMode>('upto');
	phase = $state<'idle' | 'creating' | 'error'>('idle');
	origin = $state<'review' | 'quick' | null>(null);
	error = $state<string | null>(null);
	uncertain = $state(false);
	partialCommit = $state(false);

	readonly picked = $derived(this.draft ? pickedSemesters(this.draft, this.selection) : []);
	readonly summary = $derived(summarize(this.picked));
	readonly activeKey = $derived(resolveActiveKey(this.picked, this.currentKey));

	#ids = new Map<string, string>();
	#grades: GradesStore;

	constructor(grades: GradesStore, existing: SemesterMeta[], firstRun: boolean) {
		this.#grades = grades;
		this.existing = existing;
		this.firstRun = firstRun;
		this.suggestion = suggestNextSemester(existing);
	}

	open(draft: Draft, currentKey = defaultCurrentKey(draft, this.firstRun, this.suggestion)): void {
		if (this.phase === 'creating') return;
		this.draft = draft;
		this.#ids.clear();
		this.phase = 'idle';
		this.origin = null;
		this.error = null;
		this.uncertain = false;
		this.partialCommit = false;
		this.range = this.firstRun ? 'upto' : 'only';
		this.currentKey = currentKey;
		const sel = initialSelection(draft);
		this.selection = currentKey ? applyRange(draft, sel, this.range, currentKey) : sel;
		this.expanded = defaultExpanded(draft, currentKey);
	}

	openCatalog(branch: string, currentKey?: string): void {
		this.open(catalogDraft(branch, this.existing), currentKey);
	}

	openTemplate(raw: unknown, parsed: ParsedCurriculumTemplate): void {
		this.open(templateDraft(raw, parsed, this.existing));
	}

	setCurrent(key: string): void {
		if (!this.draft || !this.draft.semesters.some((s) => s.key === key)) return;
		this.currentKey = key;
		this.selection =
			this.range === 'custom'
				? ensureOn(this.draft, this.selection, key)
				: applyRange(this.draft, this.selection, this.range, key);
	}

	setRange(mode: 'upto' | 'only'): void {
		if (!this.draft) return;
		this.range = mode;
		const key = this.activeKey ?? this.currentKey ?? this.draft.semesters[0]?.key ?? null;
		if (!key) return;
		this.currentKey = key;
		this.selection = applyRange(this.draft, this.selection, mode, key);
	}

	toggleSemester(key: string): void {
		if (!this.draft) return;
		this.range = 'custom';
		this.selection = toggleSemester(this.draft, this.selection, key);
	}

	excludeSemester(key: string): void {
		if (!this.draft) return;
		this.range = 'custom';
		this.selection = excludeSemester(this.selection, key);
	}

	toggleCourse(semKey: string, courseKey: string): void {
		if (!this.draft) return;
		this.range = 'custom';
		this.selection = toggleCourse(this.draft, this.selection, semKey, courseKey);
	}

	setAllCourses(semKey: string, on: boolean): void {
		if (!this.draft) return;
		this.range = 'custom';
		this.selection = setAllCourses(this.draft, this.selection, semKey, on);
	}

	selectAll(): void {
		if (!this.draft) return;
		this.range = 'custom';
		this.selection = selectAll(this.draft, this.selection);
	}

	clearAll(): void {
		if (!this.draft) return;
		this.range = 'custom';
		this.selection = clearAll(this.selection);
	}

	setLabel(key: string, label: string): void {
		this.selection = setLabel(this.selection, key, label);
	}

	toggleExpanded(key: string): void {
		this.expanded = { ...this.expanded, [key]: !this.expanded[key] };
	}

	setAllExpanded(on: boolean): void {
		if (!this.draft) return;
		const next: Record<string, boolean> = {};
		for (const sem of this.draft.semesters) next[sem.key] = on;
		this.expanded = next;
	}

	get allExpanded(): boolean {
		return Boolean(
			this.draft &&
				this.draft.semesters.length > 0 &&
				this.draft.semesters.every((s) => Boolean(this.expanded[s.key]))
		);
	}

	async create(origin: 'review' | 'quick' = 'review'): Promise<boolean> {
		if (!this.draft || this.phase === 'creating') return false;
		const request = buildBatchRequest(this.draft, this.selection, this.currentKey, (k) => this.#idFor(k));
		if (!request) return false;
		this.phase = 'creating';
		this.origin = origin;
		this.error = null;
		this.uncertain = false;
		this.partialCommit = false;
		try {
			await this.#grades.createSemesterBatch(request);
			return true;
		} catch (error) {
			this.phase = 'error';
			this.uncertain = error instanceof UnknownOutcomeError;
			this.partialCommit = error instanceof ApiError && error.status === 409;
			this.error = describeCreateError(error);
			return false;
		}
	}

	/**
	 * Verify with the server before discarding ids from an unconfirmed create attempt.
	 * Returns 'committed' if any sent ids already exist on the server, 'offline' if reload failed, or 'clear'.
	 */
	async resolveUncertain(): Promise<'committed' | 'offline' | 'clear'> {
		if (!this.uncertain || this.#ids.size === 0) return 'clear';
		const sentIds = [...this.#ids.values()];
		try {
			await this.#grades.reload();
		} catch {
			this.error = "still couldn't reach the server to verify — try again once you're back online";
			return 'offline';
		}
		const committed = sentIds.filter((id) => this.#grades.semesters.some((s) => s.id === id));
		if (committed.length > 0) {
			const active = this.#grades.semesters.find((s) => s.isActive);
			if (active) this.#grades.activeSemesterId = active.id;
			this.uncertain = false;
			return 'committed';
		}
		this.uncertain = false;
		return 'clear';
	}

	/**
	 * Return to review. If the previous attempt had an unknown outcome, verify with the server first:
	 * returns true if any of the previous ids were already committed (caller should navigate to dashboard).
	 */
	async backToReview(): Promise<boolean> {
		if (this.phase === 'creating') return false;
		const status = await this.resolveUncertain();
		if (status === 'committed') return true;
		if (status === 'offline') return false;
		this.phase = 'idle';
		this.origin = null;
		this.error = null;
		this.partialCommit = false;
		return false;
	}

	#idFor(key: string): string {
		let id = this.#ids.get(key);
		if (!id) {
			id = generateId();
			this.#ids.set(key, id);
		}
		return id;
	}
}

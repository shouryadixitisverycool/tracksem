import type { Course, SemesterMeta } from '$lib/types';
import {
	BRANCHES,
	COURSE_CREDITS,
	DEFAULT_COURSES,
	getBranchInfo,
	getCourses,
	getSemesters
} from './data/courses.ts';
import {
	TEMPLATE_LIMITS,
	defaultTemplateComponents,
	isCurriculumTemplate,
	parseCurriculumTemplate,
	type ParsedCurriculumTemplate
} from './curriculumTemplate.ts';

export const LABEL_MAX = 100;
export const BACKUP_MAX_BYTES = 5 * 1024 * 1024;
export const ONBOARDING_STEPS = ['pick program', 'review', 'create'] as const;

// ── Types ───────────────────────────────────────────────────────────────────

export type ProgramGroupId = 'ug-single' | 'ug-dual' | 'pg';

export type ProgramSummary = {
	branch: string;
	badge: string;
	name: string;
	group: ProgramGroupId;
	semesters: number;
	courses: number;
	credits: number;
	templated: number;
	note: string | null;
};

export type ProgramGroup = {
	id: ProgramGroupId;
	title: string;
	programs: ProgramSummary[];
};

export type DraftCourse = {
	key: string;
	code: string;
	title: string;
	credits: number | null;
	color: string;
	parts: number;
};

export type DraftSemester = {
	key: string;
	name: string;
	defaultLabel: string;
	existing: boolean;
	courses: DraftCourse[];
};

type DraftBase = {
	title: string;
	subtitle: string | null;
	note: string | null;
	semesters: DraftSemester[];
};

export type Draft =
	| (DraftBase & { source: 'catalog'; branch: string })
	| (DraftBase & { source: 'template'; raw: unknown });

export type SemesterPick = {
	on: boolean;
	label: string;
	courses: Record<string, boolean>;
};

export type Selection = Record<string, SemesterPick>;
export type RangeMode = 'upto' | 'only' | 'custom';
export type CheckState = 'checked' | 'unchecked' | 'mixed';

export type PickedSemester = {
	key: string;
	index: number;
	name: string;
	label: string;
	courses: DraftCourse[];
};

export type SelectionSummary = {
	semesters: number;
	courses: number;
	credits: number;
	templated: number;
	emptySemesters: number;
};

export type CatalogBatchSemester = {
	id: string;
	semester: string;
	label: string;
	courseIds: string[];
};

export type TemplateBatchSemester = {
	id: string;
	index: number;
	label: string;
	courseIndices: number[];
};

export type SemesterBatchRequest =
	| { source: 'catalog'; branch: string; activeIndex: number; semesters: CatalogBatchSemester[] }
	| { source: 'template'; template: unknown; activeIndex: number; semesters: TemplateBatchSemester[] };

export type SemesterBatchResponse = {
	semesters: SemesterMeta[];
	courses: Course[];
	activeId: string;
};

export type NextSemesterSuggestion = {
	branch: string;
	semester: string;
};

export type JsonClassification =
	| { kind: 'empty' }
	| { kind: 'error'; message: string }
	| { kind: 'template'; raw: unknown; parsed: ParsedCurriculumTemplate }
	| { kind: 'backup'; semesters: number; courses: number; labels: string[] };

type ExistingSem = Pick<SemesterMeta, 'branch' | 'semester' | 'label' | 'isActive'>;

// ── Catalog materialization ─────────────────────────────────────────────────

const templateFor = (id: string) => DEFAULT_COURSES.find((c) => c.id === id);

/** Components a seeded catalog course will get: DEFAULT_COURSES template → catalog components → 0 (defaults) */
export function catalogTemplateParts(course: Course): number {
	return templateFor(course.id)?.components.length || course.components.length || 0;
}

/** The exact Course row seeding inserts (template_id preserved for "reset to defaults"). Never mutate the result's components. */
export function materializeCatalogCourse(selected: Course): Course {
	const template = templateFor(selected.id);
	const components = template?.components.length
		? template.components
		: selected.components.length
			? selected.components
			: defaultTemplateComponents();
	return {
		id: selected.id,
		name: selected.name,
		fullName: selected.fullName,
		color: selected.color,
		credits: selected.credits ?? COURSE_CREDITS[selected.id] ?? null,
		templateId: selected.id,
		components
	};
}

// ── Programs ────────────────────────────────────────────────────────────────

const BADGE_OVERRIDES: Record<string, string> = {
	'M.Tech CSE': 'M.TECH',
	'MS by Research': 'MS-R',
	PhD: 'PHD'
};

const GROUP_META: { id: ProgramGroupId; title: string }[] = [
	{ id: 'ug-single', title: 'ug · single degree' },
	{ id: 'ug-dual', title: 'ug · dual degree' },
	{ id: 'pg', title: 'postgraduate' }
];

export function programGroup(branch: string): ProgramGroupId {
	const info = getBranchInfo(branch);
	if (info?.group === 'pg') return 'pg';
	if (info?.label.includes('(Dual Degree)')) return 'ug-dual';
	return 'ug-single';
}

export function programBadge(branch: string): string {
	return Object.hasOwn(BADGE_OVERRIDES, branch) ? BADGE_OVERRIDES[branch] : branch;
}

export function programName(branch: string): string {
	const label = getBranchInfo(branch)?.label ?? branch;
	const idx = label.indexOf(' · ');
	const tail = idx >= 0 ? label.slice(idx + 3) : label;
	return tail.replace(/\s*\(Dual Degree\)$/, '');
}

export function programSummary(branch: string): ProgramSummary {
	const sems = getSemesters(branch);
	let courses = 0;
	let credits = 0;
	let templated = 0;
	for (const sem of sems) {
		for (const course of getCourses(branch, sem)) {
			courses++;
			credits += course.credits ?? COURSE_CREDITS[course.id] ?? 0;
			if (catalogTemplateParts(course) > 0) templated++;
		}
	}
	return {
		branch,
		badge: programBadge(branch),
		name: programName(branch),
		group: programGroup(branch),
		semesters: sems.length,
		courses,
		credits,
		templated,
		note: getBranchInfo(branch)?.note ?? null
	};
}

export function programGroups(): ProgramGroup[] {
	const buckets: Record<ProgramGroupId, ProgramSummary[]> = {
		'ug-single': [],
		'ug-dual': [],
		pg: []
	};
	for (const branch of BRANCHES) {
		const summary = programSummary(branch);
		buckets[summary.group].push(summary);
	}
	return GROUP_META.map(({ id, title }) => ({
		id,
		title,
		programs: buckets[id]
	})).filter((g) => g.programs.length > 0);
}

export function semesterSummary(branch: string, sem: string): { courses: number; credits: number; templated: number } {
	const list = getCourses(branch, sem);
	let credits = 0;
	let templated = 0;
	for (const course of list) {
		credits += course.credits ?? COURSE_CREDITS[course.id] ?? 0;
		if (catalogTemplateParts(course) > 0) templated++;
	}
	return { courses: list.length, credits, templated };
}

export function formatCredits(n: number): string {
	return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

// ── Drafts ──────────────────────────────────────────────────────────────────

export const defaultCatalogLabel = (branch: string, sem: string): string =>
	`${branch} · ${sem}`.slice(0, LABEL_MAX);

export function catalogDraft(branch: string, existing: ExistingSem[] = []): Draft {
	const info = getBranchInfo(branch);
	return {
		source: 'catalog',
		branch,
		title: programBadge(branch),
		subtitle: info?.label ?? branch,
		note: info?.note ?? null,
		semesters: getSemesters(branch).map((name) => ({
			key: name,
			name,
			defaultLabel: defaultCatalogLabel(branch, name),
			existing: existing.some((s) => s.branch === branch && s.semester === name),
			courses: getCourses(branch, name).map((c) => ({
				key: c.id,
				code: c.name,
				title: c.fullName,
				color: c.color,
				credits: c.credits ?? COURSE_CREDITS[c.id] ?? null,
				parts: catalogTemplateParts(c)
			}))
		}))
	};
}

export function templateDraft(
	raw: unknown,
	parsed: ParsedCurriculumTemplate,
	existing: ExistingSem[] = []
): Draft {
	return {
		source: 'template',
		raw,
		title: parsed.name ?? parsed.branch,
		subtitle: parsed.college,
		note: parsed.note,
		semesters: parsed.semesters.map((s, i) => ({
			key: String(i),
			name: s.name,
			defaultLabel: s.label,
			existing: existing.some(
				(e) =>
					e.label.toLowerCase() === s.label.toLowerCase() ||
					(e.branch === s.branch && e.semester === s.name)
			),
			courses: s.courses.map((c, j) => ({
				key: String(j),
				code: c.code,
				title: c.name,
				credits: c.credits,
				color: c.color,
				parts: c.components?.length ?? 0
			}))
		}))
	};
}

// ── Selection helpers (immutable) ───────────────────────────────────────────

function allCourseMap(sem: DraftSemester, value: boolean): Record<string, boolean> {
	const map: Record<string, boolean> = {};
	for (const course of sem.courses) map[course.key] = value;
	return map;
}

function defaultPick(sem: DraftSemester): SemesterPick {
	return { on: false, label: sem.defaultLabel, courses: allCourseMap(sem, true) };
}

function pickFor(sem: DraftSemester, sel: Selection): SemesterPick {
	return sel[sem.key] ?? defaultPick(sem);
}

function withOn(sem: DraftSemester, pick: SemesterPick, on: boolean): SemesterPick {
	if (!on) return { ...pick, on: false };
	const hasAny = sem.courses.some((c) => Boolean(pick.courses[c.key]));
	if (hasAny || sem.courses.length === 0) return { ...pick, on: true };
	return { ...pick, on: true, courses: allCourseMap(sem, true) };
}

export function initialSelection(draft: Draft): Selection {
	const sel: Selection = {};
	for (const sem of draft.semesters) sel[sem.key] = defaultPick(sem);
	return sel;
}

export function checkState(sem: DraftSemester, pick: SemesterPick | undefined): CheckState {
	if (!pick || !pick.on) return 'unchecked';
	if (sem.courses.length === 0) return 'checked';
	return sem.courses.every((c) => Boolean(pick.courses[c.key])) ? 'checked' : 'mixed';
}

export function applyRange(
	draft: Draft,
	sel: Selection,
	mode: 'upto' | 'only',
	currentKey: string
): Selection {
	const currentIndex = draft.semesters.findIndex((s) => s.key === currentKey);
	if (currentIndex === -1) return sel;
	const next: Selection = { ...sel };
	for (let i = 0; i < draft.semesters.length; i++) {
		const sem = draft.semesters[i];
		const on = sem.key === currentKey || (mode === 'upto' && i < currentIndex && !sem.existing);
		next[sem.key] = withOn(sem, pickFor(sem, sel), on);
	}
	return next;
}

export function ensureOn(draft: Draft, sel: Selection, key: string): Selection {
	const sem = draft.semesters.find((s) => s.key === key);
	if (!sem) return sel;
	return { ...sel, [key]: withOn(sem, pickFor(sem, sel), true) };
}

export function toggleSemester(draft: Draft, sel: Selection, key: string): Selection {
	const sem = draft.semesters.find((s) => s.key === key);
	if (!sem) return sel;
	const pick = pickFor(sem, sel);
	const state = checkState(sem, pick);
	if (state === 'mixed') {
		return { ...sel, [key]: { ...pick, on: true, courses: allCourseMap(sem, true) } };
	}
	if (state === 'checked') {
		return { ...sel, [key]: { ...pick, on: false } };
	}
	return { ...sel, [key]: withOn(sem, pick, true) };
}

export function excludeSemester(sel: Selection, key: string): Selection {
	const pick = sel[key];
	if (!pick) return sel;
	return { ...sel, [key]: { ...pick, on: false } };
}

export function toggleCourse(
	draft: Draft,
	sel: Selection,
	semKey: string,
	courseKey: string
): Selection {
	const sem = draft.semesters.find((s) => s.key === semKey);
	if (!sem || !sem.courses.some((c) => c.key === courseKey)) return sel;
	const pick = pickFor(sem, sel);
	if (!pick.on) {
		const courses = allCourseMap(sem, false);
		courses[courseKey] = true;
		return { ...sel, [semKey]: { ...pick, on: true, courses } };
	}
	return {
		...sel,
		[semKey]: {
			...pick,
			courses: { ...pick.courses, [courseKey]: !pick.courses[courseKey] }
		}
	};
}

export function setAllCourses(
	draft: Draft,
	sel: Selection,
	semKey: string,
	on: boolean
): Selection {
	const sem = draft.semesters.find((s) => s.key === semKey);
	if (!sem) return sel;
	const pick = pickFor(sem, sel);
	return {
		...sel,
		[semKey]: { ...pick, on: true, courses: allCourseMap(sem, on) }
	};
}

export function selectAll(draft: Draft, sel: Selection): Selection {
	const next: Selection = { ...sel };
	for (const sem of draft.semesters) {
		const pick = pickFor(sem, sel);
		next[sem.key] = { ...pick, on: true, courses: allCourseMap(sem, true) };
	}
	return next;
}

export function clearAll(sel: Selection): Selection {
	const next: Selection = {};
	for (const [key, pick] of Object.entries(sel)) {
		next[key] = { ...pick, on: false };
	}
	return next;
}

export function setLabel(sel: Selection, key: string, label: string): Selection {
	const pick = sel[key];
	if (!pick) return sel;
	return { ...sel, [key]: { ...pick, label } };
}

export function pickedSemesters(draft: Draft, sel: Selection): PickedSemester[] {
	const picked: PickedSemester[] = [];
	for (let index = 0; index < draft.semesters.length; index++) {
		const sem = draft.semesters[index];
		const pick = sel[sem.key];
		if (!pick?.on) continue;
		picked.push({
			key: sem.key,
			index,
			name: sem.name,
			label: pick.label.trim() || sem.defaultLabel,
			courses: sem.courses.filter((c) => Boolean(pick.courses[c.key]))
		});
	}
	return picked;
}

export function summarize(picked: PickedSemester[]): SelectionSummary {
	let courses = 0;
	let credits = 0;
	let templated = 0;
	let emptySemesters = 0;
	for (const sem of picked) {
		if (sem.courses.length === 0) emptySemesters++;
		for (const course of sem.courses) {
			courses++;
			credits += course.credits ?? 0;
			if (course.parts > 0) templated++;
		}
	}
	return { semesters: picked.length, courses, credits, templated, emptySemesters };
}

export function resolveActiveKey(picked: PickedSemester[], currentKey: string | null): string | null {
	if (picked.length === 0) return null;
	if (currentKey && picked.some((p) => p.key === currentKey)) return currentKey;
	return picked[picked.length - 1].key;
}

export function defaultCurrentKey(
	draft: Draft,
	firstRun: boolean,
	suggestion: NextSemesterSuggestion | null
): string | null {
	if (draft.semesters.length === 0) return null;
	if (
		draft.source === 'catalog' &&
		suggestion &&
		suggestion.branch === draft.branch &&
		draft.semesters.some((s) => s.key === suggestion.semester)
	) {
		return suggestion.semester;
	}
	if (firstRun) return draft.semesters[0].key;
	const firstNew = draft.semesters.find((s) => !s.existing);
	return firstNew ? firstNew.key : draft.semesters[draft.semesters.length - 1].key;
}

export function defaultExpanded(draft: Draft, currentKey: string | null): Record<string, boolean> {
	if (draft.semesters.length <= 2) {
		const map: Record<string, boolean> = {};
		for (const sem of draft.semesters) map[sem.key] = true;
		return map;
	}
	return currentKey ? { [currentKey]: true } : {};
}

export function buildBatchRequest(
	draft: Draft,
	sel: Selection,
	currentKey: string | null,
	idFor: (key: string) => string
): SemesterBatchRequest | null {
	const picked = pickedSemesters(draft, sel);
	if (picked.length === 0) return null;
	const activeKey = resolveActiveKey(picked, currentKey);
	const activeIndex = Math.max(0, picked.findIndex((p) => p.key === activeKey));
	const label = (p: PickedSemester) => p.label.slice(0, LABEL_MAX).trim();
	return draft.source === 'catalog'
		? {
				source: 'catalog',
				branch: draft.branch,
				activeIndex,
				semesters: picked.map((p) => ({
					id: idFor(p.key),
					semester: p.name,
					label: label(p),
					courseIds: p.courses.map((c) => c.key)
				}))
			}
		: {
				source: 'template',
				template: draft.raw,
				activeIndex,
				semesters: picked.map((p) => ({
					id: idFor(p.key),
					index: Number(p.key),
					label: label(p),
					courseIndices: p.courses.map((c) => Number(c.key))
				}))
			};
}

// ── Returning-user suggestion ───────────────────────────────────────────────

export function suggestNextSemester(existing: ExistingSem[]): NextSemesterSuggestion | null {
	const catalog = existing.filter((s) => getSemesters(s.branch).includes(s.semester));
	if (catalog.length === 0) return null;
	const branch = (catalog.find((s) => s.isActive) ?? catalog[catalog.length - 1]).branch;
	const order = getSemesters(branch);
	const have = new Set(existing.filter((s) => s.branch === branch).map((s) => s.semester));
	const maxIdx = Math.max(...[...have].map((s) => order.indexOf(s)));
	for (let i = maxIdx + 1; i < order.length; i++) {
		if (!have.has(order[i])) return { branch, semester: order[i] };
	}
	return null;
}

// ── JSON classification ─────────────────────────────────────────────────────

function isPlainObject(value: unknown): value is Record<string, unknown> {
	return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function looksLikeBackup(payload: unknown): payload is Record<string, unknown> {
	if (!isPlainObject(payload) || !Array.isArray(payload.semesters)) return false;
	if (payload.app === 'tracksem') return true;
	return payload.semesters.some(
		(s) => isPlainObject(s) && typeof s.label === 'string' && Array.isArray(s.courses)
	);
}

function backupSummary(root: Record<string, unknown>): {
	semesters: number;
	courses: number;
	labels: string[];
} {
	const rawSemesters = Array.isArray(root.semesters) ? root.semesters : [];
	let courses = 0;
	const labels: string[] = [];
	for (const sem of rawSemesters) {
		if (!isPlainObject(sem)) continue;
		if (Array.isArray(sem.courses)) courses += sem.courses.length;
		if (typeof sem.label === 'string' && sem.label.trim() && labels.length < 6) {
			labels.push(sem.label.trim());
		}
	}
	return { semesters: rawSemesters.length, courses, labels };
}

export function classifyJson(text: string): JsonClassification {
	const trimmed = text.trim();
	if (!trimmed) return { kind: 'empty' };
	const bytes = new TextEncoder().encode(text).length;
	if (bytes > BACKUP_MAX_BYTES) return { kind: 'error', message: 'file is too large (max 5 MB)' };
	let json: unknown;
	try {
		json = JSON.parse(trimmed);
	} catch {
		return { kind: 'error', message: 'invalid JSON — check the syntax and try again' };
	}
	if (!isCurriculumTemplate(json) && looksLikeBackup(json)) {
		return { kind: 'backup', ...backupSummary(json) };
	}
	if (bytes > TEMPLATE_LIMITS.maxBytes) {
		return { kind: 'error', message: 'template file is too large (max 500 KB)' };
	}
	const parsed = parseCurriculumTemplate(json);
	return parsed.ok
		? { kind: 'template', raw: json, parsed: parsed.template }
		: { kind: 'error', message: parsed.error };
}

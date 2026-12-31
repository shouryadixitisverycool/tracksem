import { GRADE_POINTS } from '../grading.ts';
import { PAST_GRADE_LETTERS } from '../types.ts';
import {
	TEMPLATE_LIMITS,
	parseCurriculumTemplate,
	templateToImportSemesters,
	type TemplateImportSemester
} from '../curriculumTemplate.ts';
import { getCourses, getSemesters, hasCatalogSemester } from '../data/courses.ts';
import { materializeCatalogCourse } from '../onboarding.ts';

export const MAX_NAME_LENGTH = 100;

const SAFE_ID = /^[A-Za-z0-9_-]{1,255}$/;

export function isSafeId(value: unknown): value is string {
	return typeof value === 'string' && SAFE_ID.test(value);
}

export type Validated<T = unknown> = { ok: true; value: T } | { ok: false; error: string };
export type Validator = (value: unknown) => Validated;

const ok = <T>(value: T): Validated<T> => ({ ok: true, value });
const fail = (error: string): Validated<never> => ({ ok: false, error });

function isFiniteNumber(value: unknown): value is number {
	return typeof value === 'number' && Number.isFinite(value);
}

export const nonNegativeOrNull: Validator = (value) => {
	if (value === null || value === undefined) return ok(null);
	return isFiniteNumber(value) && value >= 0 ? ok(value) : fail('must be a number ≥ 0 or empty');
};

export const positiveNumber: Validator = (value) =>
	isFiniteNumber(value) && value > 0 ? ok(value) : fail('must be a number > 0');

export const weight: Validator = (value) =>
	isFiniteNumber(value) && value >= 0 && value <= 100 ? ok(value) : fail('weight must be between 0 and 100');

export const percentOrNull: Validator = (value) => {
	if (value === null || value === undefined) return ok(null);
	return isFiniteNumber(value) && value >= 0 && value <= 100 ? ok(value) : fail('must be between 0 and 100 or empty');
};

export const bestOf: Validator = (value) => {
	if (value === null || value === undefined) return ok(null);
	return Number.isInteger(value) && (value as number) >= 1 ? ok(value) : fail('best-of must be a whole number ≥ 1');
};

export const statsMode: Validator = (value) =>
	value === 'global' || value === 'per-sub' ? ok(value) : fail("stats mode must be 'global' or 'per-sub'");

export const name: Validator = (value) => {
	if (typeof value !== 'string') return fail('name must be text');
	const trimmed = value.trim();
	if (!trimmed) return fail('name cannot be empty');
	if (trimmed.length > MAX_NAME_LENGTH) return fail(`name must be at most ${MAX_NAME_LENGTH} characters`);
	return ok(trimmed);
};

export const MAX_SCALE_SOURCES = 50;

/**
 * A scale rule ({ from: ids | 'course', mode, combine }) or null to stop scaling. Shape check only;
 * same-course and cycle checks need the course and live in db.ts.
 */
export const scale: Validator = (value) => {
	if (value === null || value === undefined) return ok(null);
	if (typeof value !== 'object' || Array.isArray(value)) return fail('scale must be an object or null');
	const raw = value as Record<string, unknown>;
	const mode = raw.mode ?? 'absolute';
	const combine = raw.combine ?? 'weight';
	if (mode !== 'absolute' && mode !== 'relative') return fail("scale mode must be 'absolute' or 'relative'");
	if (combine !== 'weight' && combine !== 'equal') return fail("scale combine must be 'weight' or 'equal'");

	if (raw.from === 'course') return ok({ from: 'course', mode, combine });
	if (!Array.isArray(raw.from) || raw.from.length === 0) return fail("scale from must be a list of item ids or 'course'");
	if (raw.from.length > MAX_SCALE_SOURCES) return fail(`scale from can list at most ${MAX_SCALE_SOURCES} items`);
	if (!raw.from.every(isSafeId)) return fail('invalid scale source id');
	return ok({ from: [...new Set(raw.from as string[])], mode, combine });
};

export const classSize: Validator = (value) => {
	if (value === null || value === undefined) return ok(null);
	return Number.isInteger(value) && (value as number) > 0 ? ok(value) : fail('class size must be a whole number > 0');
};

export const credits: Validator = (value) => {
	if (value === null || value === undefined) return ok(null);
	return isFiniteNumber(value) && value >= 0 && value <= 40 ? ok(value) : fail('credits must be between 0 and 40');
};

export const officialGrade: Validator = (value) => {
	if (value === null || value === undefined || value === '') return ok(null);
	return typeof value === 'string' && value in GRADE_POINTS ? ok(value) : fail('unknown letter grade');
};

const GRADING_PROFILES = ['standard', 'lenient', 'strict', 'past'];

/** One of the fixed presets; 'standard' is stored as null */
export const gradingProfile: Validator = (value) => {
	if (value === null || value === undefined || value === 'standard') return ok(null);
	return typeof value === 'string' && GRADING_PROFILES.includes(value)
		? ok(value)
		: fail("grading profile must be 'standard', 'lenient', 'strict' or 'past'");
};

export const MAX_SOURCE_LENGTH = 120;

/** { shares: { A: 12, 'A-': 18, … }, source } — percentages per letter, adding up to at most 100 */
export const pastGrades: Validator = (value) => {
	if (value === null || value === undefined) return ok(null);
	if (typeof value !== 'object' || Array.isArray(value)) return fail('past grades must be an object or null');
	const raw = value as Record<string, unknown>;
	const sharesIn = raw.shares ?? {};
	if (typeof sharesIn !== 'object' || sharesIn === null || Array.isArray(sharesIn)) return fail('shares must be an object of letter → %');
	const unknown = Object.keys(sharesIn).find((key) => !(PAST_GRADE_LETTERS as readonly string[]).includes(key));
	if (unknown !== undefined) return fail(`shares: unknown letter ${unknown}`);

	const shares = {} as Record<string, number>;
	let total = 0;
	for (const letter of PAST_GRADE_LETTERS) {
		const share = (sharesIn as Record<string, unknown>)[letter] ?? 0;
		if (!isFiniteNumber(share) || share < 0 || share > 100) return fail(`shares: ${letter} must be between 0 and 100`);
		shares[letter] = share;
		total += share;
	}
	if (total > 100 + 1e-6) return fail('shares add up to more than 100%');

	const source = raw.source ?? '';
	if (typeof source !== 'string') return fail('source must be text');
	if (source.trim().length > MAX_SOURCE_LENGTH) return fail(`source must be at most ${MAX_SOURCE_LENGTH} characters`);
	return ok({ shares, source: source.trim() });
};

/** { cutoffs: { A: 78, 'A-': 70, … }, source } — the professor's posted % cutoffs, every letter, falling from A to D */
export const markCutoffs: Validator = (value) => {
	if (value === null || value === undefined) return ok(null);
	if (typeof value !== 'object' || Array.isArray(value)) return fail('mark cutoffs must be an object or null');
	const raw = value as Record<string, unknown>;
	const cutoffsIn = raw.cutoffs;
	if (typeof cutoffsIn !== 'object' || cutoffsIn === null || Array.isArray(cutoffsIn)) return fail('cutoffs must be an object of letter → %');
	const unknown = Object.keys(cutoffsIn).find((key) => !(PAST_GRADE_LETTERS as readonly string[]).includes(key));
	if (unknown !== undefined) return fail(`cutoffs: unknown letter ${unknown}`);

	const cutoffs = {} as Record<string, number>;
	let above: { letter: string; min: number } | null = null;
	for (const letter of PAST_GRADE_LETTERS) {
		const min = (cutoffsIn as Record<string, unknown>)[letter];
		if (min === undefined || min === null) return fail(`cutoffs: ${letter} is missing`);
		if (!isFiniteNumber(min) || min < 0 || min > 100) return fail(`cutoffs: ${letter} must be between 0 and 100`);
		if (above && min >= above.min) return fail(`cutoffs: ${letter} (${min}) must be lower than ${above.letter} (${above.min})`);
		cutoffs[letter] = min;
		above = { letter, min };
	}

	const source = typeof raw.source === 'string' ? raw.source.trim() : '';
	if (!source) return fail('say where the cutoffs came from (source)');
	if (source.length > MAX_SOURCE_LENGTH) return fail(`source must be at most ${MAX_SOURCE_LENGTH} characters`);
	return ok({ cutoffs, source });
};

export const color: Validator = (value) =>
	typeof value === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(value) ? ok(value) : fail('color must be a hex value');

export const COMPONENT_FIELDS: Record<string, Validator> = {
	score: nonNegativeOrNull,
	weight,
	maxScore: positiveNumber,
	name,
	bestOf,
	statsMode,
	scale,
	classAvg: nonNegativeOrNull,
	classMedian: nonNegativeOrNull,
	classMax: nonNegativeOrNull,
	classStdDev: nonNegativeOrNull,
	classFullPct: percentOrNull
};

export const SUB_ITEM_FIELDS: Record<string, Validator> = {
	score: nonNegativeOrNull,
	maxScore: positiveNumber,
	name,
	scale,
	classAvg: nonNegativeOrNull,
	classMedian: nonNegativeOrNull,
	classMax: nonNegativeOrNull,
	classStdDev: nonNegativeOrNull,
	classFullPct: percentOrNull
};

export const COURSE_FIELDS: Record<string, Validator> = {
	name,
	fullName: name,
	classSize,
	credits,
	officialGrade,
	gradingProfile,
	pastGrades,
	markCutoffs
};

export function validateField(fields: Record<string, Validator>, field: unknown, value: unknown): Validated {
	if (typeof field !== 'string' || !Object.hasOwn(fields, field)) return fail('unknown field');
	const result = fields[field](value);
	return result.ok ? result : fail(`${field}: ${result.error}`);
}

export function jsonError(status: number, error: string): Response {
	return Response.json({ error }, { status });
}

/** Parse a JSON request body, returning null for malformed or non-object bodies */
export async function readJsonObject(request: Request): Promise<Record<string, unknown> | null> {
	try {
		const body = await request.json();
		return body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
	} catch {
		return null;
	}
}

export type ValidatedTemplateImport = {
	semesters: TemplateImportSemester[];
	activate: boolean;
	templateName: string | null;
};

/**
 * Strictly validate a POST /api/templates/import body.
 * Accepts either a raw curriculum template JSON object or a wrapper
 * `{ template, semesterIndices?, labelOverride?, activate? }`.
 */
export function validateTemplateImportRequest(payload: unknown): Validated<ValidatedTemplateImport> {
	if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
		return fail('request body must be a JSON object');
	}
	const body = payload as Record<string, unknown>;
	const isWrapped = Object.hasOwn(body, 'template');
	const rawTemplate = isWrapped ? body.template : body;

	const parsed = parseCurriculumTemplate(rawTemplate);
	if (!parsed.ok) return fail(parsed.error);

	const semCount = parsed.template.semesters.length;
	let semesterIndices: number[] | undefined;
	if (body.semesterIndices !== undefined && body.semesterIndices !== null) {
		if (!Array.isArray(body.semesterIndices) || body.semesterIndices.length === 0) {
			return fail('semesterIndices must be a non-empty list of semester indices');
		}
		const seen = new Set<number>();
		const indices: number[] = [];
		for (const item of body.semesterIndices) {
			if (typeof item !== 'number' || !Number.isInteger(item) || item < 0 || item >= semCount) {
				return fail(`semester index out of range (expected 0 to ${semCount - 1})`);
			}
			if (seen.has(item)) return fail(`duplicate semester index ${item}`);
			seen.add(item);
			indices.push(item);
		}
		semesterIndices = indices;
	}

	let labelOverride: string | undefined;
	if (body.labelOverride !== undefined && body.labelOverride !== null && body.labelOverride !== '') {
		const selectedCount = semesterIndices ? semesterIndices.length : semCount;
		if (selectedCount !== 1) {
			return fail('labelOverride can only be used when importing a single semester');
		}
		const checkedLabel = name(body.labelOverride);
		if (!checkedLabel.ok) return fail(`labelOverride: ${checkedLabel.error}`);
		labelOverride = checkedLabel.value as string;
	}

	let activate = false;
	if (body.activate !== undefined) {
		if (typeof body.activate !== 'boolean') return fail('activate must be true or false');
		activate = body.activate;
	}

	return ok({
		semesters: templateToImportSemesters(parsed.template, { semesterIndices, labelOverride }),
		activate,
		templateName: parsed.template.name
	});
}

export type ValidatedBatchSemester = TemplateImportSemester & { id: string };
export type ValidatedSemesterBatch = { semesters: ValidatedBatchSemester[]; activeIndex: number };

/** Strictly validate a POST /api/semesters/batch body for catalog or template onboarding creation */
export function validateSemesterBatchRequest(payload: unknown): Validated<ValidatedSemesterBatch> {
	if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
		return fail('request body must be a JSON object');
	}
	const body = payload as Record<string, unknown>;

	if (!Array.isArray(body.semesters) || body.semesters.length === 0) {
		return fail('semesters: must be a non-empty list');
	}
	if (body.semesters.length > TEMPLATE_LIMITS.maxSemesters) {
		return fail(`semesters: can include at most ${TEMPLATE_LIMITS.maxSemesters} semesters`);
	}

	if (
		typeof body.activeIndex !== 'number' ||
		!Number.isInteger(body.activeIndex) ||
		body.activeIndex < 0 ||
		body.activeIndex >= body.semesters.length
	) {
		return fail(`activeIndex: must be a whole number between 0 and ${body.semesters.length - 1}`);
	}
	const activeIndex = body.activeIndex;

	const rawEntries: { raw: Record<string, unknown>; id: string; label: string }[] = [];
	const seenIds = new Set<string>();
	for (let i = 0; i < body.semesters.length; i++) {
		const item = body.semesters[i];
		const where = `semesters[${i}]`;
		if (!item || typeof item !== 'object' || Array.isArray(item)) {
			return fail(`${where}: must be an object`);
		}
		const raw = item as Record<string, unknown>;
		if (!isSafeId(raw.id)) {
			return fail(`${where}.id: invalid semester id`);
		}
		if (seenIds.has(raw.id)) {
			return fail(`${where}.id: duplicate semester id ${raw.id}`);
		}
		seenIds.add(raw.id);

		const checkedLabel = name(raw.label);
		if (!checkedLabel.ok) {
			return fail(`${where}.label: ${checkedLabel.error}`);
		}
		rawEntries.push({ raw, id: raw.id, label: checkedLabel.value as string });
	}

	let resultSemesters: ValidatedBatchSemester[];

	if (body.source === 'catalog') {
		if (typeof body.branch !== 'string' || getSemesters(body.branch).length === 0) {
			return fail('branch: unknown catalog branch');
		}
		const branch = body.branch;
		const seenSemesters = new Set<string>();
		resultSemesters = [];

		for (let i = 0; i < rawEntries.length; i++) {
			const { raw, id, label } = rawEntries[i];
			const where = `semesters[${i}]`;
			if (typeof raw.semester !== 'string' || !hasCatalogSemester(branch, raw.semester)) {
				return fail(`${where}.semester: unknown semester for ${branch}`);
			}
			if (seenSemesters.has(raw.semester)) {
				return fail(`${where}.semester: duplicate semester ${raw.semester}`);
			}
			seenSemesters.add(raw.semester);

			if (!Array.isArray(raw.courseIds)) {
				return fail(`${where}.courseIds: must be a list`);
			}
			const catalogCourses = getCourses(branch, raw.semester);
			const validCourseIds = new Set(catalogCourses.map((c) => c.id));
			const wanted = new Set<string>();
			for (let j = 0; j < raw.courseIds.length; j++) {
				const cid = raw.courseIds[j];
				if (!isSafeId(cid)) {
					return fail(`${where}.courseIds[${j}]: invalid course id`);
				}
				if (wanted.has(cid)) {
					return fail(`${where}.courseIds[${j}]: duplicate course id ${cid}`);
				}
				if (!validCourseIds.has(cid)) {
					return fail(`Course ${cid} is not in ${branch} ${raw.semester} — reload the page`);
				}
				wanted.add(cid);
			}

			const courses = catalogCourses
				.filter((c) => wanted.has(c.id))
				.map(materializeCatalogCourse);
			resultSemesters.push({ id, label, branch, semester: raw.semester, courses });
		}
	} else if (body.source === 'template') {
		const parsed = parseCurriculumTemplate(body.template);
		if (!parsed.ok) return fail(parsed.error);
		const tpl = parsed.template;

		const seenIndices = new Set<number>();
		const selected: { id: string; label: string; index: number; courseIndices: number[] }[] = [];

		for (let i = 0; i < rawEntries.length; i++) {
			const { raw, id, label } = rawEntries[i];
			const where = `semesters[${i}]`;
			if (
				typeof raw.index !== 'number' ||
				!Number.isInteger(raw.index) ||
				raw.index < 0 ||
				raw.index >= tpl.semesters.length
			) {
				return fail(`${where}.index: out of range`);
			}
			if (seenIndices.has(raw.index)) {
				return fail(`${where}.index: duplicate semester index ${raw.index}`);
			}
			seenIndices.add(raw.index);

			if (!Array.isArray(raw.courseIndices)) {
				return fail(`${where}.courseIndices: must be a list`);
			}
			const courseCount = tpl.semesters[raw.index].courses.length;
			const seenCourses = new Set<number>();
			for (let j = 0; j < raw.courseIndices.length; j++) {
				const ci = raw.courseIndices[j];
				if (typeof ci !== 'number' || !Number.isInteger(ci) || ci < 0 || ci >= courseCount) {
					return fail(`${where}.courseIndices[${j}]: out of range`);
				}
				if (seenCourses.has(ci)) {
					return fail(`${where}.courseIndices[${j}]: duplicate course index ${ci}`);
				}
				seenCourses.add(ci);
			}
			const courseIndices = [...seenCourses].sort((a, b) => a - b);
			selected.push({ id, label, index: raw.index, courseIndices });
		}

		const subTemplate = {
			...tpl,
			semesters: selected.map((entry) => {
				const orig = tpl.semesters[entry.index];
				return {
					...orig,
					label: entry.label,
					courses: entry.courseIndices.map((ci) => orig.courses[ci])
				};
			})
		};

		const imported = templateToImportSemesters(subTemplate);
		resultSemesters = imported.map((sem, i) => ({ ...sem, id: selected[i].id }));
	} else {
		return fail("source must be 'catalog' or 'template'");
	}

	const totalCourses = resultSemesters.reduce((sum, s) => sum + s.courses.length, 0);
	if (totalCourses > TEMPLATE_LIMITS.maxTotalCourses) {
		return fail(`semesters: total courses (${totalCourses}) exceeds limit of ${TEMPLATE_LIMITS.maxTotalCourses}`);
	}

	return ok({ semesters: resultSemesters, activeIndex });
}

import type { Component, Course, SemesterMeta, SubItem } from './types';
import { COURSE_PALETTE } from './data/courses.ts';

export const CUSTOM_TEMPLATE_ID = 'custom';

export const TEMPLATE_LIMITS = {
	// Stays under @sveltejs/adapter-node's default 512 KiB BODY_SIZE_LIMIT even with JSON wrapper headroom.
	maxBytes: 500 * 1024,
	maxSemesters: 50,
	maxCoursesPerSemester: 50,
	maxTotalCourses: 500,
	maxComponentsPerCourse: 100,
	maxSubItemsPerComponent: 200,
	/** Matches validation.ts MAX_NAME_LENGTH for course codes, component names, and sub-item names */
	maxNameLength: 100,
	/** Matches importData.ts LIMITS.text for semester names/labels, branches, and full course titles */
	maxTextLength: 200,
	maxNoteLength: 300
} as const;

const HEX_COLOR = /^#[0-9a-fA-F]{3,8}$/;

export type TemplateSubItem = {
	name: string;
	maxScore: number;
};

export type TemplateComponent = {
	name: string;
	weight: number;
	maxScore: number;
	bestOf?: number;
	statsMode?: 'global' | 'per-sub';
	subItems?: TemplateSubItem[];
};

export type TemplateCourse = {
	/** Short course code / label (stored in Course.name) */
	code: string;
	/** Full course title (stored in Course.fullName) */
	name: string;
	credits: number | null;
	color: string;
	components?: TemplateComponent[];
};

export type TemplateSemester = {
	name: string;
	label: string;
	branch: string;
	courses: TemplateCourse[];
};

export type ParsedCurriculumTemplate = {
	name: string | null;
	branch: string;
	college: string | null;
	note: string | null;
	semesters: TemplateSemester[];
};

export type ExportedCurriculumTemplate = {
	app: 'tracksem';
	kind: 'template';
	version: 1;
	name: string;
	exportedAt: string;
	semesters: {
		name: string;
		label: string;
		branch: string;
		courses: {
			code: string;
			name: string;
			credits: number | null;
			color: string;
			components?: TemplateComponent[];
		}[];
	}[];
};

export type TemplateImportSemester = {
	label: string;
	branch: string;
	semester: string;
	courses: Course[];
};

export type TemplateParseResult =
	| { ok: true; template: ParsedCurriculumTemplate }
	| { ok: false; error: string };

class TemplateError extends Error {}

type Obj = Record<string, unknown>;

function asObject(value: unknown, where: string): Obj {
	if (!value || typeof value !== 'object' || Array.isArray(value)) {
		throw new TemplateError(`${where} must be an object`);
	}
	return value as Obj;
}

function optionalText(value: unknown, where: string, maxLen: number): string | null {
	if (value === undefined || value === null) return null;
	if (typeof value !== 'string') throw new TemplateError(`${where} must be text`);
	const trimmed = value.trim();
	if (!trimmed) return null;
	if (trimmed.length > maxLen) throw new TemplateError(`${where} must be at most ${maxLen} characters`);
	return trimmed;
}

function requiredText(value: unknown, where: string, maxLen = TEMPLATE_LIMITS.maxNameLength): string {
	if (typeof value !== 'string') throw new TemplateError(`${where} must be text`);
	const trimmed = value.trim();
	if (!trimmed) throw new TemplateError(`${where} cannot be empty`);
	if (trimmed.length > maxLen) throw new TemplateError(`${where} must be at most ${maxLen} characters`);
	return trimmed;
}

function isFiniteNumber(value: unknown): value is number {
	return typeof value === 'number' && Number.isFinite(value);
}

function parseCredits(value: unknown, where: string): number | null {
	if (value === undefined || value === null) return null;
	if (!isFiniteNumber(value) || value < 0 || value > 40) {
		throw new TemplateError(`${where} must be a number between 0 and 40`);
	}
	return value;
}

function parseColor(value: unknown, where: string, index: number): string {
	if (value === undefined || value === null || value === '') {
		return COURSE_PALETTE[index % COURSE_PALETTE.length];
	}
	if (typeof value !== 'string' || !HEX_COLOR.test(value.trim())) {
		throw new TemplateError(`${where} must be a hex color (e.g. #22d3ee)`);
	}
	return value.trim();
}

function parseTemplateSubItem(value: unknown, where: string): TemplateSubItem {
	const raw = asObject(value, where);
	const name = requiredText(raw.name, `${where}.name`);
	let maxScore = 100;
	if (raw.maxScore !== undefined && raw.maxScore !== null) {
		if (!isFiniteNumber(raw.maxScore) || raw.maxScore <= 0) {
			throw new TemplateError(`${where}.maxScore must be a number > 0`);
		}
		maxScore = raw.maxScore;
	}
	return { name, maxScore };
}

function parseTemplateComponent(value: unknown, where: string): TemplateComponent {
	const raw = asObject(value, where);
	const name = requiredText(raw.name, `${where}.name`);

	let weight = 0;
	if (raw.weight !== undefined && raw.weight !== null) {
		if (!isFiniteNumber(raw.weight) || raw.weight < 0 || raw.weight > 100) {
			throw new TemplateError(`${where}.weight must be between 0 and 100`);
		}
		weight = raw.weight;
	}

	let maxScore = 100;
	if (raw.maxScore !== undefined && raw.maxScore !== null) {
		if (!isFiniteNumber(raw.maxScore) || raw.maxScore <= 0) {
			throw new TemplateError(`${where}.maxScore must be a number > 0`);
		}
		maxScore = raw.maxScore;
	}

	let bestOf: number | undefined;
	if (raw.bestOf !== undefined && raw.bestOf !== null) {
		if (!Number.isInteger(raw.bestOf) || (raw.bestOf as number) < 1) {
			throw new TemplateError(`${where}.bestOf must be a whole number >= 1`);
		}
		bestOf = raw.bestOf as number;
	}

	let statsMode: 'global' | 'per-sub' | undefined;
	if (raw.statsMode !== undefined && raw.statsMode !== null) {
		if (raw.statsMode !== 'global' && raw.statsMode !== 'per-sub') {
			throw new TemplateError(`${where}.statsMode must be 'global' or 'per-sub'`);
		}
		statsMode = raw.statsMode;
	}

	let subItems: TemplateSubItem[] | undefined;
	if (raw.subItems !== undefined && raw.subItems !== null) {
		if (!Array.isArray(raw.subItems)) throw new TemplateError(`${where}.subItems must be a list`);
		if (raw.subItems.length > TEMPLATE_LIMITS.maxSubItemsPerComponent) {
			throw new TemplateError(`${where}.subItems has more than ${TEMPLATE_LIMITS.maxSubItemsPerComponent} entries`);
		}
		if (raw.subItems.length > 0) {
			subItems = raw.subItems.map((sub, idx) => parseTemplateSubItem(sub, `${where}.subItems[${idx}]`));
		}
	}

	return {
		name,
		weight,
		maxScore,
		...(bestOf !== undefined ? { bestOf } : {}),
		...(statsMode === 'per-sub' ? { statsMode } : {}),
		...(subItems ? { subItems } : {})
	};
}

function parseTemplateCourse(value: unknown, where: string, index: number): TemplateCourse {
	const raw = asObject(value, where);

	// Validate string types and lengths for all accepted naming fields (GradeVault + tracksem)
	const codeField = optionalText(raw.code, `${where}.code`, TEMPLATE_LIMITS.maxNameLength);
	const gvCodeField = optionalText(raw.course_code, `${where}.course_code`, TEMPLATE_LIMITS.maxNameLength);
	const fullNameField = optionalText(raw.fullName, `${where}.fullName`, TEMPLATE_LIMITS.maxTextLength);
	const gvNameField = optionalText(raw.course_name, `${where}.course_name`, TEMPLATE_LIMITS.maxTextLength);
	const nameMaxLen = fullNameField !== null ? TEMPLATE_LIMITS.maxNameLength : TEMPLATE_LIMITS.maxTextLength;
	const nameField = optionalText(raw.name, `${where}.name`, nameMaxLen);

	const explicitCode = codeField ?? gvCodeField;
	const explicitTitle = fullNameField ?? gvNameField;

	let code: string;
	let title: string;
	if (explicitCode) {
		code = explicitCode;
		title = explicitTitle ?? nameField ?? explicitCode;
	} else if (nameField && fullNameField) {
		code = nameField;
		title = fullNameField;
	} else {
		const fallback = nameField ?? explicitTitle;
		if (!fallback) {
			throw new TemplateError(`${where} must include a course name or code`);
		}
		code = fallback.slice(0, TEMPLATE_LIMITS.maxNameLength).trim();
		title = explicitTitle ?? fallback;
	}

	const credits = parseCredits(raw.credits, `${where}.credits`);
	const color = parseColor(raw.color, `${where}.color`, index);

	let components: TemplateComponent[] | undefined;
	if (raw.components !== undefined && raw.components !== null) {
		if (!Array.isArray(raw.components)) throw new TemplateError(`${where}.components must be a list`);
		if (raw.components.length > TEMPLATE_LIMITS.maxComponentsPerCourse) {
			throw new TemplateError(`${where}.components has more than ${TEMPLATE_LIMITS.maxComponentsPerCourse} entries`);
		}
		components = raw.components.map((comp, idx) => parseTemplateComponent(comp, `${where}.components[${idx}]`));
	}

	return {
		code,
		name: title,
		credits,
		color,
		...(components !== undefined ? { components } : {})
	};
}

function buildSemesterLabel(prefix: string | null, semName: string): string {
	if (!prefix) return semName;
	if (semName.toLowerCase().startsWith(prefix.toLowerCase())) return semName;
	const combined = `${prefix} · ${semName}`;
	if (combined.length <= TEMPLATE_LIMITS.maxTextLength) return combined;
	return semName;
}

/**
 * Heuristic detector for distinguishing a curriculum template JSON from a full tracksem data backup.
 * Full tracksem exports (`{ app: 'tracksem', version: 1, semesters: [{ id, label, branch, semester, courses }] }`)
 * return false unless explicitly marked with `kind: 'template'`.
 */
export function isCurriculumTemplate(payload: unknown): boolean {
	if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return false;
	const root = payload as Obj;
	if (root.kind === 'template') return true;
	if (root.template_name !== undefined || root.templateName !== undefined) return true;
	if (root.app === 'tracksem') return false;
	if (!Array.isArray(root.semesters) || root.semesters.length === 0) return false;
	return root.semesters.some((sem) => {
		if (!sem || typeof sem !== 'object' || Array.isArray(sem)) return false;
		const s = sem as Obj;
		if (typeof s.name === 'string' && s.label === undefined) return true;
		if (Array.isArray(s.courses)) {
			return s.courses.some((course) => {
				if (!course || typeof course !== 'object' || Array.isArray(course)) return false;
				const c = course as Obj;
				return c.course_name !== undefined || c.course_code !== undefined || c.code !== undefined;
			});
		}
		return false;
	});
}

/**
 * Parse and strictly validate a custom curriculum template JSON.
 * Supports both GradeVault templates (`{ template_name, semesters: [{ name, courses: [{ course_name, course_code, credits }] }] }`)
 * and tracksem templates (`{ app?, kind?, name?, branch?, semesters: [{ name, label?, courses: [{ code?, name, fullName?, credits?, color?, components? }] }] }`).
 */
export function parseCurriculumTemplate(payload: unknown): TemplateParseResult {
	try {
		const root = asObject(payload, 'template');
		if (root.app !== undefined && root.app !== 'tracksem') {
			throw new TemplateError('unsupported app identifier');
		}
		if (root.kind !== undefined && root.kind !== 'template') {
			throw new TemplateError("template kind must be 'template'");
		}
		if (root.app === 'tracksem' && root.kind !== 'template') {
			throw new TemplateError(
				'this looks like a full tracksem backup, not a curriculum template — use "import JSON" in the dashboard data menu to restore scores and grades'
			);
		}

		const templateName =
			optionalText(root.template_name, 'template_name', TEMPLATE_LIMITS.maxTextLength) ??
			optionalText(root.templateName, 'templateName', TEMPLATE_LIMITS.maxTextLength) ??
			optionalText(root.name, 'name', TEMPLATE_LIMITS.maxTextLength);
		const rootBranch = optionalText(root.branch, 'branch', TEMPLATE_LIMITS.maxTextLength);
		const college = optionalText(root.college, 'college', TEMPLATE_LIMITS.maxTextLength);
		const note = optionalText(root.note, 'note', TEMPLATE_LIMITS.maxNoteLength);

		if (!Array.isArray(root.semesters)) {
			throw new TemplateError('semesters must be a list');
		}
		if (root.semesters.length === 0) {
			throw new TemplateError('template must contain at least one semester');
		}
		if (root.semesters.length > TEMPLATE_LIMITS.maxSemesters) {
			throw new TemplateError(`template has more than ${TEMPLATE_LIMITS.maxSemesters} semesters`);
		}

		const defaultBranch = rootBranch ?? templateName ?? 'custom';
		const labelPrefix = rootBranch ?? templateName;

		let totalCourses = 0;
		const semesters: TemplateSemester[] = root.semesters.map((value, semIdx) => {
			const where = `semesters[${semIdx}]`;
			const raw = asObject(value, where);

			const nameField = optionalText(raw.name, `${where}.name`, TEMPLATE_LIMITS.maxTextLength);
			const semField = optionalText(raw.semester, `${where}.semester`, TEMPLATE_LIMITS.maxTextLength);
			const labelField = optionalText(raw.label, `${where}.label`, TEMPLATE_LIMITS.maxTextLength);
			const semBranch = optionalText(raw.branch, `${where}.branch`, TEMPLATE_LIMITS.maxTextLength) ?? defaultBranch;

			const semName = nameField ?? semField ?? labelField;
			if (!semName) {
				throw new TemplateError(`${where} must have a name`);
			}

			const label = labelField ?? buildSemesterLabel(labelPrefix, semName);

			let rawCourses: unknown[];
			if (raw.courses === undefined || raw.courses === null) {
				rawCourses = [];
			} else if (!Array.isArray(raw.courses)) {
				throw new TemplateError(`${where}.courses must be a list`);
			} else {
				rawCourses = raw.courses;
			}

			if (rawCourses.length > TEMPLATE_LIMITS.maxCoursesPerSemester) {
				throw new TemplateError(
					`${where}.courses has more than ${TEMPLATE_LIMITS.maxCoursesPerSemester} entries`
				);
			}
			totalCourses += rawCourses.length;
			if (totalCourses > TEMPLATE_LIMITS.maxTotalCourses) {
				throw new TemplateError(`template has more than ${TEMPLATE_LIMITS.maxTotalCourses} courses in total`);
			}

			const courses = rawCourses.map((course, courseIdx) =>
				parseTemplateCourse(course, `${where}.courses[${courseIdx}]`, courseIdx)
			);

			return { name: semName, label, branch: semBranch, courses };
		});

		return {
			ok: true,
			template: {
				name: templateName,
				branch: defaultBranch,
				college,
				note,
				semesters
			}
		};
	} catch (error) {
		if (error instanceof TemplateError) return { ok: false, error: error.message };
		throw error;
	}
}

/** Default empty-weight components assigned to template courses that omit component breakdowns */
export function defaultTemplateComponents(): Component[] {
	return [
		{
			id: 'quiz',
			name: 'Quiz',
			weight: 0,
			maxScore: 100,
			score: null,
			subItems: [
				{ id: 'quiz-1', name: 'Quiz 1', score: null, maxScore: 100 },
				{ id: 'quiz-2', name: 'Quiz 2', score: null, maxScore: 100 }
			]
		},
		{ id: 'midsem', name: 'Midsem', weight: 0, maxScore: 100, score: null },
		{ id: 'endsem', name: 'Endsem', weight: 0, maxScore: 100, score: null }
	];
}

function materializeComponents(components: TemplateComponent[] | undefined): Component[] {
	if (components === undefined) return defaultTemplateComponents();
	return components.map((comp, compIdx) => {
		const subItems: SubItem[] | undefined = comp.subItems?.map((sub, subIdx) => ({
			id: `comp-${compIdx}-sub-${subIdx}`,
			name: sub.name,
			score: null,
			maxScore: sub.maxScore
		}));
		return {
			id: `comp-${compIdx}`,
			name: comp.name,
			weight: comp.weight,
			maxScore: comp.maxScore,
			score: null,
			bestOf: comp.bestOf,
			statsMode: comp.statsMode ?? 'global',
			...(subItems && subItems.length > 0 ? { subItems } : {})
		};
	});
}

/** Convert a parsed curriculum template (or a subset of its semesters) into ImportSemester rows */
export function templateToImportSemesters(
	template: ParsedCurriculumTemplate,
	options?: { semesterIndices?: number[]; labelOverride?: string }
): TemplateImportSemester[] {
	const indices = options?.semesterIndices ?? template.semesters.map((_, i) => i);
	return indices.map((semIdx) => {
		const sem = template.semesters[semIdx];
		const label =
			indices.length === 1 && options?.labelOverride ? options.labelOverride : sem.label;
		const courses: Course[] = sem.courses.map((course, courseIdx) => ({
			id: `tpl-${semIdx}-${courseIdx}`,
			name: course.code,
			fullName: course.name,
			color: course.color,
			credits: course.credits,
			templateId: CUSTOM_TEMPLATE_ID,
			components: materializeComponents(course.components)
		}));
		return {
			label,
			branch: sem.branch,
			semester: sem.name,
			courses
		};
	});
}

type ExportableSemester = Pick<SemesterMeta, 'label' | 'branch' | 'semester'> & {
	courses: Course[];
};

const clampExportText = (value: string, fallback: string, maxLen: number): string =>
	value.trim().slice(0, maxLen).trim() || fallback;

/** Build a shareable, structure-only curriculum template JSON (strips all personal scores, grades, and class stats) */
export function buildCurriculumTemplateExport(
	semesters: ExportableSemester[],
	name = 'Custom Curriculum Template',
	exportedAt = new Date().toISOString()
): ExportedCurriculumTemplate {
	return {
		app: 'tracksem',
		kind: 'template',
		version: 1,
		name: clampExportText(name, 'Custom Curriculum Template', TEMPLATE_LIMITS.maxTextLength),
		exportedAt,
		semesters: semesters.map((sem, semIdx) => ({
			name: clampExportText(sem.semester, `Semester ${semIdx + 1}`, TEMPLATE_LIMITS.maxTextLength),
			label: clampExportText(sem.label, `Semester ${semIdx + 1}`, TEMPLATE_LIMITS.maxTextLength),
			branch: clampExportText(sem.branch, 'custom', TEMPLATE_LIMITS.maxTextLength),
			courses: sem.courses.map((course) => {
				const components: TemplateComponent[] = course.components.map((comp) => {
					const subItems: TemplateSubItem[] | undefined = comp.subItems?.length
						? comp.subItems.map((sub) => ({
								name: clampExportText(sub.name, 'Sub-item', TEMPLATE_LIMITS.maxNameLength),
								maxScore: sub.maxScore
							}))
						: undefined;
					return {
						name: clampExportText(comp.name, 'Component', TEMPLATE_LIMITS.maxNameLength),
						weight: comp.weight,
						maxScore: comp.maxScore,
						...(comp.bestOf !== undefined ? { bestOf: comp.bestOf } : {}),
						...(comp.statsMode === 'per-sub' ? { statsMode: 'per-sub' as const } : {}),
						...(subItems ? { subItems } : {})
					};
				});
				const code = clampExportText(course.name, 'Course', TEMPLATE_LIMITS.maxNameLength);
				return {
					code,
					name: clampExportText(course.fullName, code, TEMPLATE_LIMITS.maxTextLength),
					credits: course.credits ?? null,
					color: course.color,
					components
				};
			})
		}))
	};
}

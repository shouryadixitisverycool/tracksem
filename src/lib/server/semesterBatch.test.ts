import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateSemesterBatchRequest } from './validation.ts';
import { DEFAULT_COURSES, getCourses } from '../data/courses.ts';
import { TEMPLATE_LIMITS } from '../curriculumTemplate.ts';
import { materializeCatalogCourse } from '../onboarding.ts';

test('1. valid catalog batch request keeps catalog course order, templateId, DEFAULT_COURSES components, and activeIndex', () => {
	const s1Catalog = getCourses('CSE', 'Semester 1');
	const s2Catalog = getCourses('CSE', 'Semester 2');
	const shuffledS2 = [...s2Catalog.map((c) => c.id)].reverse();

	const res = validateSemesterBatchRequest({
		source: 'catalog',
		branch: 'CSE',
		activeIndex: 1,
		semesters: [
			{ id: 'sem-1', semester: 'Semester 1', label: '  CSE · Sem 1  ', courseIds: [s1Catalog[0].id] },
			{ id: 'sem-2', semester: 'Semester 2', label: 'CSE · Sem 2', courseIds: shuffledS2 }
		]
	});

	assert.equal(res.ok, true);
	assert.equal(res.value.activeIndex, 1);
	assert.equal(res.value.semesters.length, 2);
	assert.equal(res.value.semesters[0].id, 'sem-1');
	assert.equal(res.value.semesters[0].label, 'CSE · Sem 1');
	assert.equal(res.value.semesters[1].id, 'sem-2');
	// Courses come out in catalog order even though input was reversed
	assert.deepEqual(
		res.value.semesters[1].courses.map((c) => c.id),
		s2Catalog.map((c) => c.id)
	);
	const iss = res.value.semesters[1].courses.find((c) => c.id === 'cs6201')!;
	const issTemplate = DEFAULT_COURSES.find((c) => c.id === 'cs6201')!;
	assert.equal(iss.templateId, 'cs6201');
	assert.deepEqual(iss.components, issTemplate.components);
});

test('2. catalog batch accepts empty courseIds and produces a 0-course semester', () => {
	const res = validateSemesterBatchRequest({
		source: 'catalog',
		branch: 'CSE',
		activeIndex: 0,
		semesters: [{ id: 'empty-1', semester: 'Semester 1', label: 'Empty S1', courseIds: [] }]
	});
	assert.equal(res.ok, true);
	assert.equal(res.value.semesters[0].courses.length, 0);
});

test('3. catalog batch rejects invalid sources, branches, semesters, courses, ids, labels, and activeIndex', () => {
	const validEntry = { id: 's1', semester: 'Semester 1', label: 'Sem 1', courseIds: [] };
	const s1Course = getCourses('CSE', 'Semester 1')[0].id;
	const s2Course = getCourses('CSE', 'Semester 2').find((c) => !getCourses('CSE', 'Semester 1').some((x) => x.id === c.id))!.id;

	const cases: [string, unknown, RegExp][] = [
		['non-object body', null, /JSON object/],
		['unknown source', { source: 'other', branch: 'CSE', activeIndex: 0, semesters: [validEntry] }, /source must be/],
		['unknown branch', { source: 'catalog', branch: 'NOPE', activeIndex: 0, semesters: [validEntry] }, /unknown catalog branch/],
		['unknown semester', { source: 'catalog', branch: 'CSE', activeIndex: 0, semesters: [{ id: 's1', semester: 'Semester 99', label: 'X', courseIds: [] }] }, /unknown semester/],
		['duplicate semester', { source: 'catalog', branch: 'CSE', activeIndex: 0, semesters: [validEntry, { ...validEntry, id: 's2' }] }, /duplicate semester/],
		['course not in semester', { source: 'catalog', branch: 'CSE', activeIndex: 0, semesters: [{ ...validEntry, courseIds: [s2Course] }] }, /not in CSE Semester 1/],
		['duplicate course ids', { source: 'catalog', branch: 'CSE', activeIndex: 0, semesters: [{ ...validEntry, courseIds: [s1Course, s1Course] }] }, /duplicate course id/],
		['unsafe course id', { source: 'catalog', branch: 'CSE', activeIndex: 0, semesters: [{ ...validEntry, courseIds: ['bad id!'] }] }, /invalid course id/],
		['duplicate entry ids', { source: 'catalog', branch: 'CSE', activeIndex: 0, semesters: [validEntry, { id: 's1', semester: 'Semester 2', label: 'S2', courseIds: [] }] }, /duplicate semester id/],
		['unsafe entry id', { source: 'catalog', branch: 'CSE', activeIndex: 0, semesters: [{ ...validEntry, id: '../bad' }] }, /invalid semester id/],
		['empty semesters', { source: 'catalog', branch: 'CSE', activeIndex: 0, semesters: [] }, /non-empty list/],
		[
			'more than 50 semesters',
			{
				source: 'catalog',
				branch: 'CSE',
				activeIndex: 0,
				semesters: Array.from({ length: TEMPLATE_LIMITS.maxSemesters + 1 }, (_, i) => ({
					id: `s-${i}`,
					semester: `Semester ${i + 1}`,
					label: `S${i}`,
					courseIds: []
				}))
			},
			/at most 50 semesters/
		],
		['empty label', { source: 'catalog', branch: 'CSE', activeIndex: 0, semesters: [{ ...validEntry, label: '   ' }] }, /label:.*empty/],
		['101-char label', { source: 'catalog', branch: 'CSE', activeIndex: 0, semesters: [{ ...validEntry, label: 'a'.repeat(101) }] }, /at most 100/],
		['activeIndex -1', { source: 'catalog', branch: 'CSE', activeIndex: -1, semesters: [validEntry] }, /activeIndex/],
		['activeIndex == length', { source: 'catalog', branch: 'CSE', activeIndex: 1, semesters: [validEntry] }, /activeIndex/],
		['activeIndex float', { source: 'catalog', branch: 'CSE', activeIndex: 0.5, semesters: [validEntry] }, /activeIndex/]
	];

	for (const [label, payload, pattern] of cases) {
		const res = validateSemesterBatchRequest(payload);
		assert.equal(res.ok, false, `expected failure for: ${label}`);
		assert.match(res.error, pattern, `unexpected error for ${label}: ${res.error}`);
	}
});

test('4. valid template batch keeps request order, sorts courseIndices ascending, applies label overrides and default components', () => {
	const gv = {
		template_name: 'Other Uni',
		semesters: [
			{
				name: 'Sem 1',
				courses: [
					{ course_code: 'C1', course_name: 'One', credits: 4 },
					{ course_code: 'C2', course_name: 'Two', credits: 3 }
				]
			},
			{
				name: 'Sem 2',
				courses: [{ course_code: 'C3', course_name: 'Three', credits: 4 }]
			},
			{
				name: 'Sem 3',
				courses: [
					{ course_code: 'C4', course_name: 'Four', credits: 4 },
					{ course_code: 'C5', course_name: 'Five', credits: 2 }
				]
			}
		]
	};

	const res = validateSemesterBatchRequest({
		source: 'template',
		template: gv,
		activeIndex: 0,
		semesters: [
			{ id: 't-2', index: 2, label: 'Custom Sem 3', courseIndices: [1, 0] },
			{ id: 't-0', index: 0, label: 'Custom Sem 1', courseIndices: [1, 0] }
		]
	});

	assert.equal(res.ok, true);
	assert.deepEqual(
		res.value.semesters.map((s) => s.id),
		['t-2', 't-0']
	);
	assert.deepEqual(
		res.value.semesters.map((s) => s.label),
		['Custom Sem 3', 'Custom Sem 1']
	);
	// Courses sorted ascending regardless of [1, 0] input order
	assert.deepEqual(
		res.value.semesters[0].courses.map((c) => c.name),
		['C4', 'C5']
	);
	assert.deepEqual(
		res.value.semesters[1].courses.map((c) => c.name),
		['C1', 'C2']
	);
	// Default components populated when template omits components
	assert.deepEqual(
		res.value.semesters[0].courses[0].components.map((c) => c.name),
		['Quiz', 'Midsem', 'Endsem']
	);
});

test('5. template batch rejects invalid templates, backups, out-of-range/duplicate indices, and >200 courses', () => {
	const gv = {
		template_name: 'Other Uni',
		semesters: [
			{ name: 'Sem 1', courses: [{ course_code: 'C1', course_name: 'One' }] },
			{ name: 'Sem 2', courses: [{ course_code: 'C2', course_name: 'Two' }] }
		]
	};
	const backup = {
		app: 'tracksem',
		version: 1,
		semesters: [{ id: 's1', label: 'S1', branch: 'CSE', semester: 'Semester 1', courses: [] }]
	};

	const backupRes = validateSemesterBatchRequest({
		source: 'template',
		template: backup,
		activeIndex: 0,
		semesters: [{ id: 'x1', index: 0, label: 'S1', courseIndices: [] }]
	});
	assert.equal(backupRes.ok, false);
	assert.match(backupRes.error, /backup/i);

	const cases: [string, unknown, RegExp][] = [
		[
			'invalid template',
			{ source: 'template', template: { bad: true }, activeIndex: 0, semesters: [{ id: 'x', index: 0, label: 'X', courseIndices: [] }] },
			/semesters must be a list/
		],
		[
			'index out of range',
			{ source: 'template', template: gv, activeIndex: 0, semesters: [{ id: 'x', index: 2, label: 'X', courseIndices: [] }] },
			/\.index: out of range/
		],
		[
			'duplicate index',
			{
				source: 'template',
				template: gv,
				activeIndex: 0,
				semesters: [
					{ id: 'x1', index: 0, label: 'X1', courseIndices: [] },
					{ id: 'x2', index: 0, label: 'X2', courseIndices: [] }
				]
			},
			/duplicate semester index/
		],
		[
			'course index out of range',
			{ source: 'template', template: gv, activeIndex: 0, semesters: [{ id: 'x', index: 0, label: 'X', courseIndices: [1] }] },
			/\.courseIndices\[0\]: out of range/
		],
		[
			'duplicate course index',
			{ source: 'template', template: gv, activeIndex: 0, semesters: [{ id: 'x', index: 0, label: 'X', courseIndices: [0, 0] }] },
			/duplicate course index/
		],
		[
			'total courses over limit',
			{
				source: 'template',
				template: {
					template_name: 'Big',
					semesters: Array.from({ length: 11 }, (_, s) => ({
						name: `S${s + 1}`,
						courses: Array.from({ length: 46 }, (_, c) => ({ course_code: `C${s}-${c}`, course_name: `C${s}-${c}` }))
					}))
				},
				activeIndex: 0,
				semesters: Array.from({ length: 11 }, (_, s) => ({
					id: `id-${s}`,
					index: s,
					label: `S${s + 1}`,
					courseIndices: Array.from({ length: 46 }, (_, c) => c)
				}))
			},
			new RegExp(String(TEMPLATE_LIMITS.maxTotalCourses))
		]
	];

	for (const [label, payload, pattern] of cases) {
		const res = validateSemesterBatchRequest(payload);
		assert.equal(res.ok, false, `expected failure for: ${label}`);
		assert.match(res.error, pattern, `unexpected error for ${label}: ${res.error}`);
	}
});

test('6. materializeCatalogCourse equivalence: validated whole catalog semester deep-equals getCourses().map(materializeCatalogCourse)', () => {
	const catalogCourses = getCourses('CSE', 'Semester 2');
	const res = validateSemesterBatchRequest({
		source: 'catalog',
		branch: 'CSE',
		activeIndex: 0,
		semesters: [
			{
				id: 'cse-s2',
				semester: 'Semester 2',
				label: 'CSE · Semester 2',
				courseIds: catalogCourses.map((c) => c.id)
			}
		]
	});
	assert.equal(res.ok, true);
	assert.deepEqual(res.value.semesters[0].courses, catalogCourses.map(materializeCatalogCourse));
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
	BRANCHES,
	BRANCH_INFO,
	COURSE_CREDITS,
	DEFAULT_COURSES,
	SEM_DATA,
	catalogIdForName,
	findTemplate,
	getBranchInfo,
	getCourses,
	getSemesters,
	hasCatalogSemester
} from './courses.ts';
import { CUSTOM_TEMPLATE_ID } from '../curriculumTemplate.ts';

const catalog = Object.values(SEM_DATA).flatMap((branch) => Object.values(branch).flat());
const catalogIds = new Set(catalog.map((course) => course.id));
const SAFE_ID = /^[A-Za-z0-9_-]{1,255}$/;
const HEX_COLOR = /^#[0-9a-fA-F]{3,8}$/;

test('every DEFAULT_COURSES template id exists in SEM_DATA', () => {
	assert.equal(catalogIds.has(CUSTOM_TEMPLATE_ID), false, 'CUSTOM_TEMPLATE_ID must not collide with any catalog id');
	assert.equal(findTemplate(CUSTOM_TEMPLATE_ID), undefined);
	for (const template of DEFAULT_COURSES) {
		assert.ok(catalogIds.has(template.id), `${template.id} (${template.name}) is not in SEM_DATA`);
		assert.equal(findTemplate(template.id)?.id, template.id);
	}
});

test('catalogIdForName resolves core Sem 2 course codes to their DEFAULT_COURSES templates', () => {
	assert.equal(catalogIdForName('CS6.201'), 'cs6201');
	assert.equal(catalogIdForName('CS2.201'), 'cs2201');
	assert.equal(catalogIdForName('CS3.303'), 'cs3303');
	assert.equal(catalogIdForName('MA2.101'), 'ma2101');
	assert.equal(catalogIdForName('MA3.101'), 'ma2101');
	assert.equal(catalogIdForName('CS1.201'), 'cs1201');
});

test('templates have components whose weights sum to at most 100', () => {
	for (const template of DEFAULT_COURSES) {
		assert.ok(template.components.length > 0, `${template.id} has no components`);
		const total = template.components.reduce((sum, comp) => sum + comp.weight, 0);
		assert.ok(total <= 100, `${template.id} weights sum to ${total}`);
	}
});

test('credits are only listed for catalog ids and are valid positive numbers', () => {
	for (const [id, credits] of Object.entries(COURSE_CREDITS)) {
		assert.ok(catalogIds.has(id), `credits listed for unknown id ${id}`);
		assert.ok(Number.isFinite(credits) && credits > 0 && credits <= 40, `invalid credits ${credits} for ${id}`);
	}
});

test('all UG single-degree, dual-degree, and PG branches have the expected semesters', () => {
	const singleDegree = ['CSE', 'ECE'];
	const dualDegree = ['CSD', 'ECD', 'CND', 'CLD', 'CHD', 'CGD'];
	const pgBranches = ['M.Tech CSE', 'MS by Research', 'PhD'];

	for (const branch of singleDegree) {
		assert.deepEqual(
			getSemesters(branch),
			Array.from({ length: 8 }, (_, i) => `Semester ${i + 1}`),
			`${branch} should have Semesters 1–8`
		);
	}
	for (const branch of dualDegree) {
		assert.deepEqual(
			getSemesters(branch),
			Array.from({ length: 10 }, (_, i) => `Semester ${i + 1}`),
			`${branch} should have Semesters 1–10`
		);
	}
	for (const branch of pgBranches) {
		assert.deepEqual(
			getSemesters(branch),
			Array.from({ length: 4 }, (_, i) => `Semester ${i + 1}`),
			`${branch} should have Semesters 1–4`
		);
	}

	assert.equal(BRANCHES.length, singleDegree.length + dualDegree.length + pgBranches.length);
});

test('BRANCH_INFO matches SEM_DATA keys exactly', () => {
	assert.deepEqual(Object.keys(BRANCH_INFO).sort(), [...BRANCHES].sort());
	for (const branch of BRANCHES) {
		const info = getBranchInfo(branch);
		assert.ok(info, `missing BRANCH_INFO for ${branch}`);
		assert.equal(info.key, branch);
		assert.ok(info.label.trim().length > 0);
		assert.ok(info.group === 'ug' || info.group === 'pg');
	}
});

test('every catalog course has valid fields, unique id per semester, and credits for Sem 5–10 & PG', () => {
	for (const [branch, semesters] of Object.entries(SEM_DATA)) {
		const isPg = getBranchInfo(branch)?.group === 'pg';
		for (const [sem, courses] of Object.entries(semesters)) {
			assert.equal(hasCatalogSemester(branch, sem), true);
			const seenIds = new Set<string>();
			const semNumber = Number(sem.replace('Semester ', ''));

			for (const course of courses) {
				assert.match(course.id, SAFE_ID, `${branch} ${sem}: unsafe id ${course.id}`);
				assert.ok(!seenIds.has(course.id), `${branch} ${sem}: duplicate id ${course.id}`);
				seenIds.add(course.id);
				assert.ok(course.name.trim().length > 0 && course.name.length <= 100, `${branch} ${sem}: invalid name`);
				assert.ok(course.fullName.trim().length > 0 && course.fullName.length <= 100, `${branch} ${sem}: invalid fullName`);
				assert.match(course.color, HEX_COLOR, `${branch} ${sem}: invalid color ${course.color}`);

				if (semNumber >= 5 || isPg) {
					assert.ok(
						typeof course.credits === 'number' && course.credits > 0,
						`${branch} ${sem} ${course.id} is missing credits`
					);
				}
			}
		}
	}
});

test('M.Tech CSE credit totals and empty PG research branches match regulations', () => {
	const sumCredits = (branch: string, sem: string) =>
		getCourses(branch, sem).reduce((sum, c) => sum + (c.credits ?? 0), 0);

	assert.equal(sumCredits('M.Tech CSE', 'Semester 1'), 18);
	assert.equal(sumCredits('M.Tech CSE', 'Semester 2'), 16);
	assert.equal(sumCredits('M.Tech CSE', 'Semester 3'), 16);
	assert.equal(sumCredits('M.Tech CSE', 'Semester 4'), 16);

	for (const branch of ['MS by Research', 'PhD']) {
		for (const sem of getSemesters(branch)) {
			assert.equal(hasCatalogSemester(branch, sem), true);
			assert.deepEqual(getCourses(branch, sem), []);
		}
	}
});

test('UG Semesters 5–10 credit totals and key courses match IIIT-H curriculum PDFs', () => {
	const sumCredits = (branch: string, sem: string) =>
		getCourses(branch, sem).reduce((sum, c) => sum + (c.credits ?? 0), 0);

	const expected: Record<string, Record<string, number>> = {
		CSE: { 'Semester 5': 16, 'Semester 6': 18, 'Semester 7': 16, 'Semester 8': 18 },
		CSD: { 'Semester 5': 22, 'Semester 6': 22, 'Semester 7': 20, 'Semester 8': 20, 'Semester 9': 12, 'Semester 10': 12 },
		ECE: { 'Semester 5': 20, 'Semester 6': 18, 'Semester 7': 16, 'Semester 8': 18 },
		ECD: { 'Semester 5': 22, 'Semester 6': 22, 'Semester 7': 20, 'Semester 8': 24, 'Semester 9': 12, 'Semester 10': 12 },
		CGD: { 'Semester 5': 22, 'Semester 6': 20, 'Semester 7': 20, 'Semester 8': 20, 'Semester 9': 12, 'Semester 10': 12 },
		CHD: { 'Semester 5': 22, 'Semester 6': 22, 'Semester 7': 22, 'Semester 8': 18, 'Semester 9': 12, 'Semester 10': 12 },
		CLD: { 'Semester 5': 22, 'Semester 6': 22, 'Semester 7': 20, 'Semester 8': 18, 'Semester 9': 12, 'Semester 10': 12 },
		CND: { 'Semester 5': 18, 'Semester 6': 18, 'Semester 7': 16, 'Semester 8': 20, 'Semester 9': 16, 'Semester 10': 16 }
	};

	for (const [branch, sems] of Object.entries(expected)) {
		for (const [sem, credits] of Object.entries(sems)) {
			assert.equal(sumCredits(branch, sem), credits, `${branch} ${sem} credit total mismatch`);
		}
	}

	// Verify key non-collision fixes and distinctive courses
	assert.ok(getCourses('CGD', 'Semester 5').some((c) => c.id === 'ma4101' && c.name === 'MA4.101'));
	assert.ok(getCourses('CHD', 'Semester 5').some((c) => c.id === 'cs3301' && c.name === 'CS3.301'));
	assert.ok(getCourses('CLD', 'Semester 5').some((c) => c.id === 'cs3301' && c.name === 'CS3.301'));
	assert.ok(getCourses('CLD', 'Semester 8').some((c) => c.id === 'cl_strm_4' && c.credits === 2));
	assert.ok(getCourses('CSE', 'Semester 6').some((c) => c.id === 'cs9301' && c.credits === 2));
	assert.ok(getCourses('ECE', 'Semester 6').some((c) => c.id === 'ec9301' && c.credits === 2));
});

test('catalog lookup helpers reject prototype property names', () => {
	for (const key of ['toString', 'constructor', '__proto__', 'valueOf']) {
		assert.equal(getBranchInfo(key), undefined);
		assert.deepEqual(getSemesters(key), []);
		assert.equal(hasCatalogSemester(key, 'Semester 1'), false);
		assert.equal(hasCatalogSemester('CSE', key), false);
		assert.deepEqual(getCourses(key, 'Semester 1'), []);
		assert.deepEqual(getCourses('CSE', key), []);
	}
});

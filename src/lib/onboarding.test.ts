import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
	BACKUP_MAX_BYTES,
	LABEL_MAX,
	applyRange,
	buildBatchRequest,
	catalogDraft,
	catalogTemplateParts,
	checkState,
	classifyJson,
	clearAll,
	defaultCurrentKey,
	defaultExpanded,
	ensureOn,
	excludeSemester,
	formatCredits,
	initialSelection,
	materializeCatalogCourse,
	pickedSemesters,
	programBadge,
	programGroups,
	programName,
	programSummary,
	resolveActiveKey,
	selectAll,
	semesterSummary,
	setAllCourses,
	setLabel,
	suggestNextSemester,
	summarize,
	templateDraft,
	toggleCourse,
	toggleSemester
} from './onboarding.ts';
import { BRANCHES, COURSE_CREDITS, DEFAULT_COURSES, getCourses, getSemesters } from './data/courses.ts';
import { TEMPLATE_LIMITS, parseCurriculumTemplate } from './curriculumTemplate.ts';

test('1. programGroups includes every branch in BRANCHES once with expected group assignments and order', () => {
	const groups = programGroups();
	assert.deepEqual(
		groups.map((g) => g.id),
		['ug-single', 'ug-dual', 'pg']
	);

	const byGroup = Object.fromEntries(groups.map((g) => [g.id, g.programs.map((p) => p.branch)]));
	assert.deepEqual(byGroup['ug-single'], ['CSE', 'ECE']);
	assert.deepEqual(byGroup['ug-dual'], ['CGD', 'CHD', 'CLD', 'CND', 'CSD', 'ECD']);
	assert.deepEqual(byGroup['pg'], ['M.Tech CSE', 'MS by Research', 'PhD']);

	const allBranches = groups.flatMap((g) => g.programs.map((p) => p.branch));
	assert.equal(allBranches.length, BRANCHES.length);
	assert.equal(new Set(allBranches).size, BRANCHES.length);
	for (const branch of BRANCHES) {
		assert.ok(allBranches.includes(branch), `missing branch ${branch}`);
	}
});

test('2. programBadge and programName format UG, dual degree, and PG labels cleanly', () => {
	assert.equal(programBadge('M.Tech CSE'), 'M.TECH');
	assert.equal(programBadge('MS by Research'), 'MS-R');
	assert.equal(programBadge('PhD'), 'PHD');
	assert.equal(programBadge('CSE'), 'CSE');

	assert.equal(programName('CSD'), 'Computer Science');
	assert.ok(!programName('CSD').includes('(Dual Degree)'));
	assert.equal(programName('CSE'), 'Computer Science & Engineering');
	assert.equal(programName('MS by Research'), 'MS by Research');
	assert.equal(formatCredits(16), '16');
	assert.equal(formatCredits(16.5), '16.5');
});

test('3. programSummary totals match catalog courses and handle empty PG branches', () => {
	const cse = programSummary('CSE');
	const sems = getSemesters('CSE');
	let expectedCourses = 0;
	let expectedCredits = 0;
	let expectedTemplated = 0;
	for (const sem of sems) {
		for (const course of getCourses('CSE', sem)) {
			expectedCourses++;
			expectedCredits += course.credits ?? COURSE_CREDITS[course.id] ?? 0;
			if (catalogTemplateParts(course) > 0) expectedTemplated++;
		}
	}
	assert.equal(cse.semesters, sems.length);
	assert.equal(cse.courses, expectedCourses);
	assert.equal(cse.credits, expectedCredits);
	assert.equal(cse.templated, expectedTemplated);
	assert.ok(cse.templated > 0);

	const msr = programSummary('MS by Research');
	assert.equal(msr.courses, 0);
	assert.equal(msr.semesters, 4);
	assert.ok(msr.note && msr.note.length > 0);
});

test('4. materializeCatalogCourse preserves templateId, defaults, credits, and never mutates DEFAULT_COURSES', () => {
	const before = JSON.stringify(DEFAULT_COURSES);

	const issCatalog = getCourses('CSE', 'Semester 2').find((c) => c.id === 'cs6201')!;
	assert.ok(issCatalog);
	const iss = materializeCatalogCourse(issCatalog);
	const issTemplate = DEFAULT_COURSES.find((c) => c.id === 'cs6201')!;
	assert.equal(iss.templateId, 'cs6201');
	assert.deepEqual(iss.components, issTemplate.components);
	assert.equal(iss.credits, COURSE_CREDITS['cs6201']);

	const untemplatedCatalog = getCourses('CSE', 'Semester 1').find((c) => !DEFAULT_COURSES.some((t) => t.id === c.id))!;
	assert.ok(untemplatedCatalog);
	const untemplated = materializeCatalogCourse({ ...untemplatedCatalog, credits: undefined });
	assert.equal(untemplated.templateId, untemplatedCatalog.id);
	assert.deepEqual(
		untemplated.components.map((c) => c.id),
		['quiz', 'midsem', 'endsem']
	);
	assert.equal(untemplated.credits, COURSE_CREDITS[untemplatedCatalog.id] ?? null);

	assert.equal(JSON.stringify(DEFAULT_COURSES), before);
});

test('5. catalogDraft builds keys, labels, part counts, and existing flags', () => {
	const draft = catalogDraft('CSE', [
		{ branch: 'CSE', semester: 'Semester 1', label: 'My Sem 1', isActive: true }
	]);
	assert.equal(draft.source, 'catalog');
	const s1 = draft.semesters[0];
	const s2 = draft.semesters[1];
	assert.equal(s1.key, 'Semester 1');
	assert.equal(s1.defaultLabel, 'CSE · Semester 1');
	assert.equal(s1.existing, true);
	assert.equal(s2.existing, false);

	const catalogS2 = getCourses('CSE', 'Semester 2');
	for (const course of s2.courses) {
		const raw = catalogS2.find((c) => c.id === course.key)!;
		assert.ok(raw);
		const expectedParts = catalogTemplateParts(raw) > 0 ? materializeCatalogCourse(raw).components.length : 0;
		assert.equal(course.parts, expectedParts);
	}
});

test('6. templateDraft builds index keys, labels, part counts, and existing match by label', () => {
	const raw = {
		template_name: 'Other Uni',
		semesters: [
			{
				name: 'Fall 1',
				courses: [
					{ course_code: 'CS101', course_name: 'Intro', credits: 4 },
					{
						course_code: 'MA101',
						course_name: 'Calc',
						credits: 4,
						components: [
							{ name: 'Mid', weight: 40 },
							{ name: 'End', weight: 60 }
						]
					}
				]
			},
			{ name: 'Spring 2', courses: [] }
		]
	};
	const parsed = parseCurriculumTemplate(raw);
	assert.equal(parsed.ok, true);
	const draft = templateDraft(raw, parsed.template, [
		{ branch: 'custom', semester: 'x', label: 'other uni · fall 1', isActive: true }
	]);
	assert.equal(draft.source, 'template');
	assert.equal(draft.semesters[0].key, '0');
	assert.equal(draft.semesters[0].defaultLabel, 'Other Uni · Fall 1');
	assert.equal(draft.semesters[0].existing, true);
	assert.equal(draft.semesters[0].courses[0].key, '0');
	assert.equal(draft.semesters[0].courses[0].parts, 0);
	assert.equal(draft.semesters[0].courses[1].key, '1');
	assert.equal(draft.semesters[0].courses[1].parts, 2);
	assert.equal(draft.semesters[1].key, '1');
	assert.equal(draft.semesters[1].existing, false);
});

test('7. applyRange supports upto, only, skips existing unless current, preserves picks, and re-ticks empty', () => {
	const draft = catalogDraft('CSE', [
		{ branch: 'CSE', semester: 'Semester 2', label: 'CSE · Semester 2', isActive: false }
	]);
	let sel = initialSelection(draft);

	// Untick one course in Semester 1 to verify preservation
	const firstCourse = draft.semesters[0].courses[0].key;
	sel = toggleCourse(draft, sel, 'Semester 1', firstCourse); // turns sem 1 on with only firstCourse
	sel = toggleCourse(draft, sel, 'Semester 1', firstCourse); // now sem 1 has 0 courses ticked

	const upto = applyRange(draft, sel, 'upto', 'Semester 3');
	assert.equal(upto['Semester 1'].on, true);
	// Had 0 ticked courses when turned on → all courses ticked
	assert.ok(draft.semesters[0].courses.every((c) => upto['Semester 1'].courses[c.key]));
	// Semester 2 is existing → skipped by upto
	assert.equal(upto['Semester 2'].on, false);
	assert.equal(upto['Semester 3'].on, true);
	assert.equal(upto['Semester 4'].on, false);

	// Untick one course in Semester 3, then switch to 'only' — course pick preserved
	const s3Course = draft.semesters[2].courses[0].key;
	const modified = toggleCourse(draft, upto, 'Semester 3', s3Course);
	const only = applyRange(draft, modified, 'only', 'Semester 3');
	assert.equal(only['Semester 1'].on, false);
	assert.equal(only['Semester 3'].on, true);
	assert.equal(only['Semester 3'].courses[s3Course], false);

	// Existing semester IS selected when it is the current one
	const onExisting = applyRange(draft, sel, 'only', 'Semester 2');
	assert.equal(onExisting['Semester 2'].on, true);

	// Unknown key leaves selection unchanged
	assert.equal(applyRange(draft, sel, 'upto', 'No Such Sem'), sel);
});

test('8. checkState and toggleSemester cycle correctly and 0-course semester is never mixed', () => {
	const cse = catalogDraft('CSE');
	const s1 = cse.semesters[0];
	let sel = initialSelection(cse);
	assert.equal(checkState(s1, sel['Semester 1']), 'unchecked');

	sel = toggleSemester(cse, sel, 'Semester 1');
	assert.equal(checkState(s1, sel['Semester 1']), 'checked');

	// Untick one course → mixed
	sel = toggleCourse(cse, sel, 'Semester 1', s1.courses[0].key);
	assert.equal(checkState(s1, sel['Semester 1']), 'mixed');

	// Toggle mixed → all courses checked
	sel = toggleSemester(cse, sel, 'Semester 1');
	assert.equal(checkState(s1, sel['Semester 1']), 'checked');

	// Untick one course, then turn off via excludeSemester, then toggle on → restores picks
	sel = toggleCourse(cse, sel, 'Semester 1', s1.courses[0].key);
	sel = excludeSemester(sel, 'Semester 1');
	assert.equal(checkState(s1, sel['Semester 1']), 'unchecked');
	sel = toggleSemester(cse, sel, 'Semester 1');
	assert.equal(sel['Semester 1'].on, true);
	assert.equal(sel['Semester 1'].courses[s1.courses[0].key], false);
	assert.equal(checkState(s1, sel['Semester 1']), 'mixed');

	// Checked → off keeps picks
	sel = toggleSemester(cse, sel, 'Semester 1'); // mixed → checked
	sel = toggleSemester(cse, sel, 'Semester 1'); // checked → unchecked
	assert.equal(sel['Semester 1'].on, false);
	assert.ok(s1.courses.every((c) => sel['Semester 1'].courses[c.key]));

	// 0-course semester (MS by Research) is never mixed
	const msr = catalogDraft('MS by Research');
	const m1 = msr.semesters[0];
	let msel = initialSelection(msr);
	assert.equal(checkState(m1, msel['Semester 1']), 'unchecked');
	msel = toggleSemester(msr, msel, 'Semester 1');
	assert.equal(checkState(m1, msel['Semester 1']), 'checked');
	msel = toggleSemester(msr, msel, 'Semester 1');
	assert.equal(checkState(m1, msel['Semester 1']), 'unchecked');
});

test('9. toggleCourse turns off-semester on with only that course; unticking last leaves semester on and mixed', () => {
	const draft = catalogDraft('CSE');
	const s1 = draft.semesters[0];
	let sel = initialSelection(draft);

	// Off semester: ticking course[1] turns semester on with only course[1]
	sel = toggleCourse(draft, sel, 'Semester 1', s1.courses[1].key);
	assert.equal(sel['Semester 1'].on, true);
	assert.equal(sel['Semester 1'].courses[s1.courses[1].key], true);
	assert.equal(sel['Semester 1'].courses[s1.courses[0].key], false);

	// Unticking the last ticked course keeps semester on and makes it mixed
	sel = toggleCourse(draft, sel, 'Semester 1', s1.courses[1].key);
	assert.equal(sel['Semester 1'].on, true);
	assert.equal(checkState(s1, sel['Semester 1']), 'mixed');
});

test('10. setAllCourses, selectAll, clearAll, excludeSemester work as specified', () => {
	const draft = catalogDraft('CSE');
	let sel = initialSelection(draft);

	sel = setAllCourses(draft, sel, 'Semester 1', false);
	assert.equal(sel['Semester 1'].on, true);
	assert.equal(checkState(draft.semesters[0], sel['Semester 1']), 'mixed');

	sel = setAllCourses(draft, sel, 'Semester 1', true);
	assert.equal(sel['Semester 1'].on, true);
	assert.equal(checkState(draft.semesters[0], sel['Semester 1']), 'checked');

	sel = selectAll(draft, sel);
	assert.ok(draft.semesters.every((s) => checkState(s, sel[s.key]) === 'checked'));

	sel = excludeSemester(sel, 'Semester 2');
	assert.equal(sel['Semester 2'].on, false);

	sel = clearAll(sel);
	assert.ok(draft.semesters.every((s) => !sel[s.key].on));
	// Course picks kept after clearAll
	assert.ok(draft.semesters[0].courses.every((c) => sel['Semester 1'].courses[c.key]));
});

test('11. pickedSemesters and summarize preserve draft order, fallback blank labels, and count empty semesters', () => {
	const raw = {
		template_name: 'Demo',
		semesters: [
			{
				name: 'S1',
				courses: [
					{ course_code: 'C1', course_name: 'One', credits: 4 },
					{ course_code: 'C2', course_name: 'Two' }
				]
			},
			{ name: 'S2', courses: [{ course_code: 'C3', course_name: 'Three', credits: 3 }] }
		]
	};
	const parsed = parseCurriculumTemplate(raw);
	assert.equal(parsed.ok, true);
	const draft = templateDraft(raw, parsed.template);
	let sel = selectAll(draft, initialSelection(draft));
	sel = setLabel(sel, '0', '   ');
	sel = setAllCourses(draft, sel, '1', false);

	const picked = pickedSemesters(draft, sel);
	assert.deepEqual(
		picked.map((p) => p.key),
		['0', '1']
	);
	assert.equal(picked[0].label, 'Demo · S1');
	assert.equal(picked[1].courses.length, 0);

	const sum = summarize(picked);
	assert.equal(sum.semesters, 2);
	assert.equal(sum.courses, 2);
	assert.equal(sum.credits, 4);
	assert.equal(sum.emptySemesters, 1);
});

test('12. resolveActiveKey prefers currentKey if picked, else last picked, else null', () => {
	const draft = catalogDraft('CSE');
	const sel = applyRange(draft, initialSelection(draft), 'upto', 'Semester 3');
	const picked = pickedSemesters(draft, sel);
	assert.equal(resolveActiveKey(picked, 'Semester 2'), 'Semester 2');
	assert.equal(resolveActiveKey(picked, 'Semester 5'), 'Semester 3');
	assert.equal(resolveActiveKey([], 'Semester 1'), null);
});

test('13. buildBatchRequest (catalog) builds activeIndex, catalog order, trimmed/capped labels, stable ids, and null when empty', () => {
	const draft = catalogDraft('CSE');
	let sel = applyRange(draft, initialSelection(draft), 'upto', 'Semester 2');
	sel = setLabel(sel, 'Semester 1', `  ${'A'.repeat(120)}  `);

	let counter = 0;
	const ids = new Map<string, string>();
	const idFor = (k: string) => {
		let id = ids.get(k);
		if (!id) ids.set(k, (id = `id-${++counter}`));
		return id;
	};

	const req1 = buildBatchRequest(draft, sel, 'Semester 2', idFor);
	const req2 = buildBatchRequest(draft, sel, 'Semester 2', idFor);
	assert.ok(req1 && req1.source === 'catalog');
	assert.ok(req2 && req2.source === 'catalog');
	assert.equal(req1.activeIndex, 1);
	assert.equal(req1.semesters[0].label.length, LABEL_MAX);
	assert.deepEqual(
		req1.semesters[0].courseIds,
		getCourses('CSE', 'Semester 1').map((c) => c.id)
	);
	assert.deepEqual(
		req1.semesters.map((s) => s.id),
		req2.semesters.map((s) => s.id)
	);

	assert.equal(buildBatchRequest(draft, clearAll(sel), 'Semester 2', idFor), null);
});

test('14. buildBatchRequest (template) emits numeric indices and keeps draft.raw reference', () => {
	const raw = {
		template_name: 'My Uni',
		semesters: [
			{ name: 'S1', courses: [{ course_code: 'A', course_name: 'A' }, { course_code: 'B', course_name: 'B' }] },
			{ name: 'S2', courses: [{ course_code: 'C', course_name: 'C' }] }
		]
	};
	const parsed = parseCurriculumTemplate(raw);
	assert.equal(parsed.ok, true);
	const draft = templateDraft(raw, parsed.template);
	let sel = initialSelection(draft);
	sel = toggleCourse(draft, sel, '0', '1');
	sel = toggleSemester(draft, sel, '1');

	const req = buildBatchRequest(draft, sel, '1', (k) => `t-${k}`);
	assert.ok(req && req.source === 'template');
	assert.equal(req.template, raw);
	assert.equal(req.activeIndex, 1);
	assert.deepEqual(req.semesters, [
		{ id: 't-0', index: 0, label: 'My Uni · S1', courseIndices: [1] },
		{ id: 't-1', index: 1, label: 'My Uni · S2', courseIndices: [0] }
	]);
});

test('15. classifyJson distinguishes empty, invalid, oversized, templates, backups, and junk objects', () => {
	assert.deepEqual(classifyJson('   '), { kind: 'empty' });
	assert.equal(classifyJson('{bad').kind, 'error');

	const bigTemplate = JSON.stringify({
		template_name: 'Huge',
		semesters: [{ name: 'S1', courses: [{ course_name: 'X', note: 'a'.repeat(TEMPLATE_LIMITS.maxBytes) }] }]
	});
	const bigTplRes = classifyJson(bigTemplate);
	assert.equal(bigTplRes.kind, 'error');
	assert.match(bigTplRes.message, /500 KB/);

	const midBackup = JSON.stringify({
		app: 'tracksem',
		version: 1,
		semesters: [
			{
				label: 'CSE · Semester 1',
				branch: 'CSE',
				semester: 'Semester 1',
				courses: [{ name: 'CS1', fullName: 'a'.repeat(TEMPLATE_LIMITS.maxBytes + 5000), components: [] }]
			}
		]
	});
	const midBackupRes = classifyJson(midBackup);
	assert.equal(midBackupRes.kind, 'backup');
	assert.equal(midBackupRes.semesters, 1);
	assert.equal(midBackupRes.courses, 1);
	assert.deepEqual(midBackupRes.labels, ['CSE · Semester 1']);

	const hugeBackup = ' '.repeat(BACKUP_MAX_BYTES + 10);
	// whitespace-only returns empty; test non-empty oversized
	const over5mb = `{"a":"${'x'.repeat(BACKUP_MAX_BYTES + 10)}"}`;
	const over5mbRes = classifyJson(over5mb);
	assert.equal(over5mbRes.kind, 'error');
	assert.match(over5mbRes.message, /5 MB/);
	assert.equal(classifyJson(hugeBackup).kind, 'empty');

	const gv = JSON.stringify({
		template_name: 'GV',
		semesters: [{ name: 'Sem 1', courses: [{ course_code: 'CS1', course_name: 'CS' }] }]
	});
	assert.equal(classifyJson(gv).kind, 'template');

	const tsTpl = JSON.stringify({
		app: 'tracksem',
		kind: 'template',
		version: 1,
		name: 'Exported',
		semesters: [{ name: 'Sem 1', label: 'CSE · Sem 1', branch: 'CSE', courses: [] }]
	});
	assert.equal(classifyJson(tsTpl).kind, 'template');

	const backup = JSON.stringify({
		app: 'tracksem',
		version: 1,
		semesters: [
			{ label: 'Sem A', branch: 'CSE', semester: 'Semester 1', courses: [{ name: 'X' }, { name: 'Y' }] },
			{ label: 'Sem B', branch: 'CSE', semester: 'Semester 2', courses: [{ name: 'Z' }] }
		]
	});
	const bRes = classifyJson(backup);
	assert.equal(bRes.kind, 'backup');
	assert.equal(bRes.semesters, 2);
	assert.equal(bRes.courses, 3);
	assert.deepEqual(bRes.labels, ['Sem A', 'Sem B']);

	assert.equal(classifyJson(JSON.stringify({ foo: 1 })).kind, 'error');
});

test('16. suggestNextSemester handles empty, sequential, finished, custom-only, and active branch priority', () => {
	assert.equal(suggestNextSemester([]), null);
	assert.deepEqual(
		suggestNextSemester([
			{ branch: 'CSE', semester: 'Semester 1', label: 'S1', isActive: false },
			{ branch: 'CSE', semester: 'Semester 2', label: 'S2', isActive: false },
			{ branch: 'CSE', semester: 'Semester 3', label: 'S3', isActive: true }
		]),
		{ branch: 'CSE', semester: 'Semester 4' }
	);
	assert.equal(
		suggestNextSemester([{ branch: 'CSE', semester: 'Semester 8', label: 'S8', isActive: true }]),
		null
	);
	assert.equal(
		suggestNextSemester([{ branch: 'custom', semester: 'Fall', label: 'Fall', isActive: true }]),
		null
	);
	// Prefers active semester's branch over a more recently added different branch
	assert.deepEqual(
		suggestNextSemester([
			{ branch: 'CSE', semester: 'Semester 2', label: 'CSE 2', isActive: true },
			{ branch: 'ECE', semester: 'Semester 1', label: 'ECE 1', isActive: false }
		]),
		{ branch: 'CSE', semester: 'Semester 3' }
	);
});

test('17. defaultCurrentKey respects firstRun, matching suggestion, and first non-existing semester', () => {
	const draft = catalogDraft('CSE', [
		{ branch: 'CSE', semester: 'Semester 1', label: 'S1', isActive: false },
		{ branch: 'CSE', semester: 'Semester 2', label: 'S2', isActive: true }
	]);
	assert.equal(defaultCurrentKey(draft, true, null), 'Semester 1');
	assert.equal(defaultCurrentKey(draft, false, { branch: 'CSE', semester: 'Semester 4' }), 'Semester 4');
	assert.equal(defaultCurrentKey(draft, false, { branch: 'ECE', semester: 'Semester 2' }), 'Semester 3');
});

test('18. defaultExpanded, ensureOn, and semesterSummary handle multi/short drafts and empty picks', () => {
	const cse = catalogDraft('CSE');
	assert.deepEqual(defaultExpanded(cse, 'Semester 2'), { 'Semester 2': true });
	assert.deepEqual(defaultExpanded(cse, null), {});

	const shortRaw = {
		template_name: 'Short',
		semesters: [
			{ name: 'S1', courses: [] },
			{ name: 'S2', courses: [] }
		]
	};
	const parsed = parseCurriculumTemplate(shortRaw);
	assert.equal(parsed.ok, true);
	const shortDraft = templateDraft(shortRaw, parsed.template);
	assert.deepEqual(defaultExpanded(shortDraft, '0'), { '0': true, '1': true });

	let sel = initialSelection(cse);
	sel = setAllCourses(cse, sel, 'Semester 1', false);
	sel = excludeSemester(sel, 'Semester 1');
	sel = ensureOn(cse, sel, 'Semester 1');
	assert.equal(sel['Semester 1'].on, true);
	assert.ok(cse.semesters[0].courses.every((c) => sel['Semester 1'].courses[c.key]));
	assert.equal(ensureOn(cse, sel, 'Unknown'), sel);

	const s2 = semesterSummary('CSE', 'Semester 2');
	assert.equal(s2.courses, getCourses('CSE', 'Semester 2').length);
	assert.ok(s2.credits > 0);
	assert.ok(s2.templated > 0);
});

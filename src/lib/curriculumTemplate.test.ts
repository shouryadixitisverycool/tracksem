import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
	CUSTOM_TEMPLATE_ID,
	TEMPLATE_LIMITS,
	buildCurriculumTemplateExport,
	isCurriculumTemplate,
	parseCurriculumTemplate,
	templateToImportSemesters
} from './curriculumTemplate.ts';
import { validateTemplateImportRequest } from './server/validation.ts';
import { parseImport } from './server/importData.ts';

test('parses GradeVault template format with codes, empty codes, and empty semesters', () => {
	const gv = {
		template_name: 'M.Tech CSE',
		branch: 'M.Tech CSE',
		college: 'IIIT Hyderabad',
		note: 'Semester 1 courses are fixed.',
		semesters: [
			{
				name: 'Semester 1',
				courses: [
					{ course_name: 'Data Structures & Algorithms for Problem Solving', course_code: '', credits: 6 },
					{ course_name: 'Advanced Operating Systems', course_code: 'CS3.501', credits: 4 }
				]
			},
			{
				name: 'Semester 2',
				courses: []
			}
		]
	};

	assert.equal(isCurriculumTemplate(gv), true);
	const parsed = parseCurriculumTemplate(gv);
	assert.equal(parsed.ok, true);
	assert.equal(parsed.template.name, 'M.Tech CSE');
	assert.equal(parsed.template.branch, 'M.Tech CSE');
	assert.equal(parsed.template.college, 'IIIT Hyderabad');
	assert.equal(parsed.template.note, 'Semester 1 courses are fixed.');
	assert.equal(parsed.template.semesters.length, 2);

	const [s1, s2] = parsed.template.semesters;
	assert.equal(s1.label, 'M.Tech CSE · Semester 1');
	assert.equal(s1.courses.length, 2);
	// Empty course_code falls back to course_name for short code
	assert.equal(s1.courses[0].code, 'Data Structures & Algorithms for Problem Solving');
	assert.equal(s1.courses[0].name, 'Data Structures & Algorithms for Problem Solving');
	assert.equal(s1.courses[0].credits, 6);
	assert.equal(s1.courses[1].code, 'CS3.501');
	assert.equal(s1.courses[1].name, 'Advanced Operating Systems');
	assert.equal(s1.courses[1].credits, 4);
	// Empty semester is valid (e.g. MS by Research / PhD)
	assert.deepEqual(s2.courses, []);

	const materialized = templateToImportSemesters(parsed.template);
	assert.equal(materialized.length, 2);
	// Default components populated when template omits components
	assert.equal(materialized[0].courses[0].components.length, 3);
	assert.deepEqual(
		materialized[0].courses[0].components.map((c) => c.name),
		['Quiz', 'Midsem', 'Endsem']
	);
	assert.equal(materialized[0].courses[0].templateId, CUSTOM_TEMPLATE_ID);
});

test('parses tracksem template format with custom colors, components, bestOf, and subItems', () => {
	const tracksemTemplate = {
		app: 'tracksem',
		kind: 'template',
		version: 1,
		name: 'IITB CSE',
		branch: 'CSE',
		semesters: [
			{
				name: 'Autumn 2026',
				courses: [
					{
						code: 'CS101',
						name: 'Computer Programming & Utilization',
						credits: 6,
						color: '#a78bfa',
						components: [
							{
								name: 'Quizzes',
								weight: 20,
								maxScore: 50,
								bestOf: 2,
								statsMode: 'per-sub',
								subItems: [
									{ name: 'Quiz 1', maxScore: 25 },
									{ name: 'Quiz 2', maxScore: 25 },
									{ name: 'Quiz 3', maxScore: 25 }
								]
							},
							{ name: 'Midsem', weight: 30 },
							{ name: 'Endsem', weight: 50, maxScore: 120 }
						]
					},
					{
						name: 'MA105',
						fullName: 'Calculus',
						credits: 0
					}
				]
			}
		]
	};

	assert.equal(isCurriculumTemplate(tracksemTemplate), true);
	const parsed = parseCurriculumTemplate(tracksemTemplate);
	assert.equal(parsed.ok, true);

	const rows = templateToImportSemesters(parsed.template);
	assert.equal(rows.length, 1);
	assert.equal(rows[0].label, 'CSE · Autumn 2026');
	const [cs101, ma105] = rows[0].courses;
	assert.equal(cs101.name, 'CS101');
	assert.equal(cs101.fullName, 'Computer Programming & Utilization');
	assert.equal(cs101.color, '#a78bfa');
	assert.equal(cs101.credits, 6);
	assert.equal(cs101.components.length, 3);
	assert.equal(cs101.components[0].bestOf, 2);
	assert.equal(cs101.components[0].statsMode, 'per-sub');
	assert.equal(cs101.components[0].subItems?.length, 3);
	assert.equal(cs101.components[0].score, null);
	assert.equal(cs101.components[0].subItems?.[0].score, null);
	assert.equal(cs101.components[1].maxScore, 100);
	assert.equal(cs101.components[2].maxScore, 120);

	assert.equal(ma105.name, 'MA105');
	assert.equal(ma105.fullName, 'Calculus');
	assert.equal(ma105.credits, 0);
	assert.equal(ma105.components.length, 3);
});

test('export template strips personal scores, official grades, class stats, and round-trips cleanly', () => {
	const exported = buildCurriculumTemplateExport(
		[
			{
				label: 'CSE · Semester 2',
				branch: 'CSE',
				semester: 'Semester 2',
				courses: [
					{
						id: 'secret-course-id',
						name: 'CS1.201',
						fullName: 'Data Structures and Algorithms',
						color: '#f472b6',
						credits: 5,
						officialGrade: 'A',
						classSize: 180,
						gradingProfile: 'lenient',
						pastGrades: {
							shares: { A: 20, 'A-': 20, B: 20, 'B-': 15, C: 15, 'C-': 5, D: 5 },
							source: 'private note'
						},
						markCutoffs: {
							cutoffs: { A: 85, 'A-': 75, B: 65, 'B-': 55, C: 45, 'C-': 35, D: 25 },
							source: 'private forum'
						},
						components: [
							{
								id: 'secret-comp-id',
								name: 'Labs',
								weight: 20,
								maxScore: 300,
								score: 280,
								bestOf: 8,
								statsMode: 'per-sub',
								classAvg: 210,
								classStdDev: 30,
								scale: { from: 'course', mode: 'absolute', combine: 'weight' },
								subItems: [
									{ id: 'secret-sub-1', name: 'Lab 1', score: 290, maxScore: 300, classAvg: 220 }
								]
							}
						]
					}
				]
			}
		],
		'My CSE Template',
		'2026-05-01T00:00:00.000Z'
	);

	const jsonText = JSON.stringify(exported);
	assert.doesNotMatch(jsonText, /secret-course-id|secret-comp-id|secret-sub-1|officialGrade|classAvg|classSize|pastGrades|markCutoffs|280|290/);
	assert.equal(exported.app, 'tracksem');
	assert.equal(exported.kind, 'template');

	const parsed = parseCurriculumTemplate(JSON.parse(jsonText));
	assert.equal(parsed.ok, true);
	const reimported = templateToImportSemesters(parsed.template);
	assert.equal(reimported[0].label, 'CSE · Semester 2');
	assert.equal(reimported[0].branch, 'CSE');
	assert.equal(reimported[0].semester, 'Semester 2');
	assert.equal(reimported[0].courses[0].name, 'CS1.201');
	assert.equal(reimported[0].courses[0].credits, 5);
	assert.equal(reimported[0].courses[0].components[0].weight, 20);
	assert.equal(reimported[0].courses[0].components[0].score, null);
	assert.equal(reimported[0].courses[0].components[0].bestOf, 8);
	assert.equal(reimported[0].courses[0].components[0].statsMode, 'per-sub');
	assert.equal(reimported[0].courses[0].components[0].subItems?.[0].score, null);
});

test('exported templates with 60 components, empty-component courses, and long backup-imported labels round-trip cleanly', () => {
	const longLabel = `${'A'.repeat(95)} (imported)`;
	const manyComponents = Array.from({ length: 60 }, (_, i) => ({
		id: `c-${i}`,
		name: `Part ${i + 1}`,
		weight: 1,
		maxScore: 100,
		score: null
	}));

	const exported = buildCurriculumTemplateExport([
		{
			label: longLabel,
			branch: 'CSE',
			semester: 'Semester 1',
			courses: [
				{ id: 'c1', name: 'CS1.201', fullName: 'Custom DSA', color: '#22d3ee', credits: 4, components: manyComponents },
				{ id: 'c2', name: 'EMPTY', fullName: 'No Components Yet', color: '#a78bfa', credits: 2, components: [] }
			]
		}
	]);

	const validated = validateTemplateImportRequest(exported);
	assert.equal(validated.ok, true);
	assert.equal(validated.value.semesters[0].label, longLabel);
	assert.equal(validated.value.semesters[0].courses[0].components.length, 60);
	assert.equal(validated.value.semesters[0].courses[0].templateId, CUSTOM_TEMPLATE_ID);
	// Explicit empty components array stays empty instead of gaining default Quiz/Midsem/Endsem
	assert.deepEqual(validated.value.semesters[0].courses[1].components, []);
});

test('template-imported semesters always remain valid for full tracksem backup restore', () => {
	const longTitle = `Advanced Topics in Distributed Consensus and Fault-Tolerant Replicated State Machines (${'X'.repeat(55)})`;
	assert.ok(longTitle.length > 100 && longTitle.length <= TEMPLATE_LIMITS.maxTextLength);

	const template = {
		template_name: 'Long Programme Name',
		semesters: [
			{
				name: `${'Semester '.repeat(12)}1`,
				courses: [{ course_code: '', course_name: longTitle, credits: 4 }]
			}
		]
	};

	const imported = validateTemplateImportRequest(template);
	assert.equal(imported.ok, true);
	assert.equal(imported.value.semesters[0].courses[0].name.length, TEMPLATE_LIMITS.maxNameLength);
	assert.equal(imported.value.semesters[0].courses[0].fullName, longTitle);

	// Full backup built from the imported semester must restore cleanly through parseImport
	const backupPayload = {
		app: 'tracksem',
		version: 1,
		exportedAt: '2026-05-01T00:00:00.000Z',
		semesters: imported.value.semesters.map((sem, idx) => ({
			id: `sem-${idx}`,
			...sem,
			isActive: idx === 0
		}))
	};
	const restored = parseImport(backupPayload);
	assert.equal(restored.ok, true);
	assert.equal(restored.semesters[0].courses[0].templateId, CUSTOM_TEMPLATE_ID);
	assert.equal(restored.semesters[0].courses[0].fullName, longTitle);
});

test('isCurriculumTemplate and parseImport distinguish full tracksem backups from templates', () => {
	const fullBackup = {
		app: 'tracksem',
		version: 1,
		exportedAt: '2026-05-01T00:00:00.000Z',
		semesters: [
			{
				id: 's1',
				label: 'CSE · Semester 1',
				branch: 'CSE',
				semester: 'Semester 1',
				isActive: true,
				courses: [
					{
						id: 'c1',
						name: 'CS0.101',
						fullName: 'Computer Programming',
						color: '#22d3ee',
						credits: 5,
						officialGrade: 'A',
						components: [{ id: 'm1', name: 'Midsem', weight: 40, maxScore: 100, score: 88 }]
					}
				]
			}
		]
	};

	assert.equal(isCurriculumTemplate(fullBackup), false);
	// Template parser must reject full tracksem backups instead of silently dropping scores/grades
	const backupAsTemplate = parseCurriculumTemplate(fullBackup);
	assert.equal(backupAsTemplate.ok, false);
	assert.match(backupAsTemplate.error, /full tracksem backup/);
	const backupViaTemplateEndpoint = validateTemplateImportRequest(fullBackup);
	assert.equal(backupViaTemplateEndpoint.ok, false);

	const backupParsed = parseImport(fullBackup);
	assert.equal(backupParsed.ok, true);
	assert.equal(backupParsed.semesters[0].label, 'CSE · Semester 1 (imported)');
	assert.equal(backupParsed.semesters[0].active, true);
	assert.equal(backupParsed.semesters[0].courses[0].officialGrade, 'A');
	assert.equal(backupParsed.semesters[0].courses[0].components[0].score, 88);

	const multiBackup = parseImport({
		app: 'tracksem',
		version: 1,
		semesters: [
			{ id: 's1', label: 'Sem 1', branch: 'CSE', semester: 'Semester 1', isActive: false, courses: [] },
			{ id: 's2', label: 'Sem 2', branch: 'CSE', semester: 'Semester 2', isActive: true, courses: [] }
		]
	});
	assert.equal(multiBackup.ok, true);
	assert.equal(multiBackup.semesters[0].active, false);
	assert.equal(multiBackup.semesters[1].active, true);

	const gvTemplate = {
		template_name: 'Other College',
		semesters: [
			{
				name: 'Fall 2026',
				courses: [{ course_code: 'CS101', course_name: 'Intro to CS', credits: 4 }]
			}
		]
	};
	assert.equal(isCurriculumTemplate(gvTemplate), true);
	const templateParsed = parseImport(gvTemplate);
	assert.equal(templateParsed.ok, true);
	assert.equal(templateParsed.semesters[0].label, 'Other College · Fall 2026');
	assert.equal(templateParsed.semesters[0].courses[0].name, 'CS101');
	assert.equal(templateParsed.semesters[0].courses[0].credits, 4);
});

test('validateTemplateImportRequest supports raw template, semester subset, labelOverride, and activate', () => {
	const template = {
		template_name: 'Custom B.Tech',
		semesters: [
			{ name: 'Sem 1', courses: [{ course_code: 'CS101', course_name: 'Prog', credits: 4 }] },
			{ name: 'Sem 2', courses: [{ course_code: 'CS102', course_name: 'DSA', credits: 4 }] }
		]
	};

	const rawRes = validateTemplateImportRequest(template);
	assert.equal(rawRes.ok, true);
	assert.equal(rawRes.value.semesters.length, 2);
	assert.equal(rawRes.value.activate, false);

	const subsetRes = validateTemplateImportRequest({
		template,
		semesterIndices: [1],
		labelOverride: 'Spring 2027',
		activate: true
	});
	assert.equal(subsetRes.ok, true);
	assert.equal(subsetRes.value.semesters.length, 1);
	assert.equal(subsetRes.value.semesters[0].label, 'Spring 2027');
	assert.equal(subsetRes.value.semesters[0].courses[0].name, 'CS102');
	assert.equal(subsetRes.value.activate, true);
});

test('rejects invalid template payloads, types, bounds, and caps', () => {
	const cases: [string, unknown][] = [
		['null body', null],
		['array body', []],
		['unsupported app', { app: 'other', semesters: [{ name: 'S1', courses: [] }] }],
		['invalid kind', { kind: 'backup', semesters: [{ name: 'S1', courses: [] }] }],
		['missing semesters', { template_name: 'X' }],
		['empty semesters', { template_name: 'X', semesters: [] }],
		[
			'too many semesters',
			{
				semesters: Array.from({ length: TEMPLATE_LIMITS.maxSemesters + 1 }, (_, i) => ({
					name: `Sem ${i + 1}`,
					courses: []
				}))
			}
		],
		[
			'too many courses in one semester',
			{
				semesters: [
					{
						name: 'Sem 1',
						courses: Array.from({ length: TEMPLATE_LIMITS.maxCoursesPerSemester + 1 }, (_, i) => ({
							course_name: `C${i}`
						}))
					}
				]
			}
		],
		[
			'too many total courses across semesters',
			{
				semesters: Array.from({ length: 11 }, (_, s) => ({
					name: `Sem ${s + 1}`,
					courses: Array.from({ length: 46 }, (_, c) => ({ course_name: `C${s}-${c}` }))
				}))
			}
		],
		['semester without name', { semesters: [{ courses: [] }] }],
		['course without name or code', { semesters: [{ name: 'S1', courses: [{ course_code: '', course_name: '   ' }] }] }],
		['course title too long', { semesters: [{ name: 'S1', courses: [{ course_name: 'x'.repeat(TEMPLATE_LIMITS.maxTextLength + 1) }] }] }],
		['course code > 100 chars', { semesters: [{ name: 'S1', courses: [{ course_code: 'x'.repeat(101), course_name: 'CS' }] }] }],
		['component name > 100 chars', { semesters: [{ name: 'S1', courses: [{ name: 'CS', components: [{ name: 'x'.repeat(101), weight: 10 }] }] }] }],
		[
			'sub-item name > 100 chars',
			{
				semesters: [
					{
						name: 'S1',
						courses: [{ name: 'CS', components: [{ name: 'Quiz', weight: 10, subItems: [{ name: 'x'.repeat(101) }] }] }]
					}
				]
			}
		],
		['negative credits', { semesters: [{ name: 'S1', courses: [{ course_name: 'CS', credits: -1 }] }] }],
		['credits > 40', { semesters: [{ name: 'S1', courses: [{ course_name: 'CS', credits: 41 }] }] }],
		['non-numeric credits', { semesters: [{ name: 'S1', courses: [{ course_name: 'CS', credits: '4' }] }] }],
		['bad hex color', { semesters: [{ name: 'S1', courses: [{ name: 'CS', color: 'red' }] }] }],
		[
			'component weight > 100',
			{ semesters: [{ name: 'S1', courses: [{ name: 'CS', components: [{ name: 'Exam', weight: 101 }] }] }] }
		],
		[
			'component maxScore <= 0',
			{ semesters: [{ name: 'S1', courses: [{ name: 'CS', components: [{ name: 'Exam', weight: 50, maxScore: 0 }] }] }] }
		],
		[
			'component bestOf < 1',
			{ semesters: [{ name: 'S1', courses: [{ name: 'CS', components: [{ name: 'Quiz', weight: 10, bestOf: 0 }] }] }] }
		],
		[
			'too many components',
			{
				semesters: [
					{
						name: 'S1',
						courses: [
							{
								name: 'CS',
								components: Array.from({ length: TEMPLATE_LIMITS.maxComponentsPerCourse + 1 }, (_, i) => ({
									name: `C${i}`,
									weight: 1
								}))
							}
						]
					}
				]
			}
		],
		[
			'too many subItems',
			{
				semesters: [
					{
						name: 'S1',
						courses: [
							{
								name: 'CS',
								components: [
									{
										name: 'Labs',
										weight: 20,
										subItems: Array.from({ length: TEMPLATE_LIMITS.maxSubItemsPerComponent + 1 }, (_, i) => ({
											name: `L${i}`
										}))
									}
								]
							}
						]
					}
				]
			}
		],
		[
			'empty semesterIndices',
			{
				template: { semesters: [{ name: 'S1', courses: [] }] },
				semesterIndices: []
			}
		],
		[
			'out of range semesterIndices',
			{
				template: { semesters: [{ name: 'S1', courses: [] }] },
				semesterIndices: [1]
			}
		],
		[
			'duplicate semesterIndices',
			{
				template: { semesters: [{ name: 'S1', courses: [] }, { name: 'S2', courses: [] }] },
				semesterIndices: [0, 0]
			}
		],
		[
			'labelOverride with multiple semesters',
			{
				template: { semesters: [{ name: 'S1', courses: [] }, { name: 'S2', courses: [] }] },
				labelOverride: 'Custom'
			}
		],
		[
			'non-boolean activate',
			{
				template: { semesters: [{ name: 'S1', courses: [] }] },
				activate: 'yes'
			}
		]
	];

	for (const [label, payload] of cases) {
		const res = validateTemplateImportRequest(payload);
		assert.equal(res.ok, false, `expected failure for: ${label}`);
	}
});

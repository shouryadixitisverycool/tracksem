import { buildCurriculumTemplateExport } from '$lib/curriculumTemplate';
import { getExportData } from '$lib/server/db';
import { isSafeId, jsonError } from '$lib/server/validation';
import type { RequestHandler } from './$types';

/** GET /api/export/template → downloadable structure-only curriculum template JSON (no scores, grades, or stats) */
export const GET: RequestHandler = async ({ locals, url }) => {
	const data = getExportData(locals.user!.id);
	const semesterId = url.searchParams.get('semesterId');

	let semesters = data.semesters;
	if (semesterId !== null) {
		if (!isSafeId(semesterId)) return jsonError(400, 'Invalid semesterId');
		semesters = semesters.filter((sem) => sem.id === semesterId);
		if (semesters.length === 0) return jsonError(404, 'Semester not found');
	} else if (semesters.length === 0) {
		return jsonError(400, 'No semesters to export as a template');
	}

	const templateName =
		semesters.length === 1 ? semesters[0].label : 'tracksem curriculum template';
	const template = buildCurriculumTemplateExport(semesters, templateName, data.exportedAt);
	const date = data.exportedAt.slice(0, 10);

	return new Response(JSON.stringify(template, null, 2), {
		headers: {
			'Content-Type': 'application/json; charset=utf-8',
			'Content-Disposition': `attachment; filename="tracksem-template-${date}.json"`,
			'Cache-Control': 'no-store'
		}
	});
};

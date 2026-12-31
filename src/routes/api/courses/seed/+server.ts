import { json } from '@sveltejs/kit';
import { seedByBranch, semesterExists } from '$lib/server/db';
import { getCourses, hasCatalogSemester } from '$lib/data/courses';
import { isSafeId, jsonError, readJsonObject } from '$lib/server/validation';
import type { RequestHandler } from './$types';

/** POST /api/courses/seed → seed catalog courses for a branch + semester into an existing semester */
export const POST: RequestHandler = async ({ request, locals }) => {
	const body = await readJsonObject(request);
	if (!body || !isSafeId(body.semesterId)) return jsonError(400, 'Missing or invalid semesterId');
	if (!semesterExists(locals.user!.id, body.semesterId)) return jsonError(404, 'Semester not found');

	const branch = typeof body.branch === 'string' ? body.branch : '';
	const semester = typeof body.semester === 'string' ? body.semester : '';
	if (!hasCatalogSemester(branch, semester)) {
		return jsonError(400, 'Unknown branch or semester in catalog');
	}
	const catalogCourses = getCourses(branch, semester);
	if (catalogCourses.length === 0) {
		return jsonError(400, 'No prescribed catalog courses for this branch and semester');
	}
	return json(seedByBranch(locals.user!.id, catalogCourses, body.semesterId));
};

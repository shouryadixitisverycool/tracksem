import { json } from '@sveltejs/kit';
import { TEMPLATE_LIMITS } from '$lib/curriculumTemplate';
import { createSemesterBatch } from '$lib/server/db';
import { notifyUserChanged } from '$lib/server/events';
import { jsonError, validateSemesterBatchRequest } from '$lib/server/validation';
import type { RequestHandler } from './$types';

const MAX_BYTES = TEMPLATE_LIMITS.maxBytes + 10 * 1024;

/** POST /api/semesters/batch → create the selected catalog/template semesters + active choice atomically */
export const POST: RequestHandler = async ({ request, locals }) => {
	const raw = await request.text();
	if (Buffer.byteLength(raw, 'utf8') > MAX_BYTES) {
		return jsonError(413, 'Request is too large (templates are limited to 500 KB)');
	}
	let payload: unknown;
	try {
		payload = JSON.parse(raw);
	} catch {
		return jsonError(400, 'Request body is not valid JSON');
	}
	const validated = validateSemesterBatchRequest(payload);
	if (!validated.ok) return jsonError(400, validated.error);
	const result = createSemesterBatch(locals.user!.id, validated.value.semesters, validated.value.activeIndex);
	if (!result.ok) return jsonError(result.status, result.error);
	notifyUserChanged(locals.user!.id);
	return json(result.value);
};

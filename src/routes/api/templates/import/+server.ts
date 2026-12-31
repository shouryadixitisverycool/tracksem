import { json } from '@sveltejs/kit';
import { TEMPLATE_LIMITS } from '$lib/curriculumTemplate';
import { importSemesters } from '$lib/server/db';
import { notifyUserChanged } from '$lib/server/events';
import { jsonError, validateTemplateImportRequest } from '$lib/server/validation';
import type { RequestHandler } from './$types';

const WRAPPER_HEADROOM_BYTES = 4096;

/**
 * POST /api/templates/import → import a custom curriculum template JSON (GradeVault or tracksem format).
 * Accepts either a raw template object or `{ template, semesterIndices?, labelOverride?, activate? }`.
 * Always creates new semesters transactionally without overwriting existing data.
 */
export const POST: RequestHandler = async ({ request, locals }) => {
	const raw = await request.text();
	if (Buffer.byteLength(raw, 'utf8') > TEMPLATE_LIMITS.maxBytes + WRAPPER_HEADROOM_BYTES) {
		return jsonError(413, 'Template file is too large (max 500 KB)');
	}

	let payload: unknown;
	try {
		payload = JSON.parse(raw);
	} catch {
		return jsonError(400, 'Template file is not valid JSON');
	}

	const validated = validateTemplateImportRequest(payload);
	if (!validated.ok) return jsonError(400, `Invalid template: ${validated.error}`);

	const semesters = importSemesters(locals.user!.id, validated.value.semesters, {
		activateFirst: validated.value.activate
	});
	notifyUserChanged(locals.user!.id);
	return json({ semesters });
};

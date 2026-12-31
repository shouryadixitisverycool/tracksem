import { json } from '@sveltejs/kit';
import { TEMPLATE_LIMITS, isCurriculumTemplate } from '$lib/curriculumTemplate';
import { BACKUP_MAX_BYTES } from '$lib/onboarding';
import { importSemesters } from '$lib/server/db';
import { notifyUserChanged } from '$lib/server/events';
import { parseImport } from '$lib/server/importData';
import { jsonError } from '$lib/server/validation';
import type { RequestHandler } from './$types';

/** POST /api/import → a tracksem JSON export or curriculum template; every semester is added as a new semester */
export const POST: RequestHandler = async ({ request, locals }) => {
	const raw = await request.text();
	const bytes = Buffer.byteLength(raw, 'utf8');
	if (bytes > BACKUP_MAX_BYTES) return jsonError(413, 'Import file is too large');

	let payload: unknown;
	try {
		payload = JSON.parse(raw);
	} catch {
		return jsonError(400, 'Import file is not valid JSON');
	}

	if (isCurriculumTemplate(payload) && bytes > TEMPLATE_LIMITS.maxBytes) {
		return jsonError(413, 'Template file is too large (max 500 KB)');
	}

	const parsed = parseImport(payload);
	if (!parsed.ok) return jsonError(400, `Invalid import: ${parsed.error}`);
	const semesters = importSemesters(locals.user!.id, parsed.semesters);
	notifyUserChanged(locals.user!.id);
	return json({ semesters });
};

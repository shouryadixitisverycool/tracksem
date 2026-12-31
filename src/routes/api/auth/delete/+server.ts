import { json } from '@sveltejs/kit';
import { verifyAndDeleteAccount } from '$lib/server/accountDelete';
import { accountDeletions, loginFailures, passwordChanges } from '$lib/server/authLimits';
import { deleteUser, getPasswordHash } from '$lib/server/db';
import { closeUserStreams } from '$lib/server/events';
import { endSession } from '$lib/server/session';
import { jsonError, readJsonObject } from '$lib/server/validation';
import type { RequestHandler } from './$types';

/** POST /api/auth/delete → { currentPassword }; permanently deletes the signed-in account and all its data */
export const POST: RequestHandler = async ({ request, locals, cookies }) => {
	const user = locals.user!;
	const body = await readJsonObject(request);
	if (!body) return jsonError(400, 'Enter your current password');

	const result = await verifyAndDeleteAccount({
		userId: user.id,
		sessionId: locals.sessionId!,
		currentPassword: body.currentPassword,
		limiter: accountDeletions,
		getPasswordHash,
		deleteUser
	});

	if (!result.ok) {
		if (result.status === 401) endSession(cookies);
		return jsonError(result.status, result.error);
	}

	passwordChanges.clear(user.id);
	loginFailures.clear(user.rollNumber);
	endSession(cookies);
	closeUserStreams(user.id);
	return json({ ok: true });
};

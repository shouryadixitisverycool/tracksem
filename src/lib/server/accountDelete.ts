import type Database from 'better-sqlite3';
import { MAX_PASSWORD_LENGTH, verifyPassword, type AttemptLimiter } from './accounts.ts';

// Kept free of $app/* and $lib/* runtime imports so node --test can exercise the real SQL and verification flow.

export type DeleteUserGuard = {
	/** Abort inside the transaction if the user's password changed after verification began */
	expectedPasswordHash?: string;
	/** Abort inside the transaction if this session was revoked or expired before deletion committed */
	requireSessionId?: string;
	now?: number;
};

/**
 * Delete a user and every row owned by them in one atomic transaction.
 * Returns true if the user existed, passed any supplied guards, and was deleted.
 */
export function deleteUserRecords(
	db: Database.Database,
	userId: string,
	guard?: DeleteUserGuard
): boolean {
	return db.transaction(() => {
		const user = db
			.prepare('SELECT password_hash FROM users WHERE id = ?')
			.get(userId) as { password_hash: string } | undefined;
		if (!user) return false;

		if (guard?.expectedPasswordHash !== undefined && user.password_hash !== guard.expectedPasswordHash) {
			return false;
		}
		if (guard?.requireSessionId !== undefined) {
			const now = guard.now ?? Date.now();
			const activeSession = db
				.prepare('SELECT 1 FROM sessions WHERE id = ? AND user_id = ? AND expires_at > ?')
				.get(guard.requireSessionId, userId, now);
			if (!activeSession) return false;
		}

		// courses.semester_id has no ON DELETE CASCADE, so courses must be deleted before semesters.
		// components and sub_items cascade from courses, and we still delete sub_items/components
		// explicitly before courses so nothing can survive even if a legacy DB lacks a FK cascade.
		db.prepare(
			`DELETE FROM sub_items WHERE component_id IN (
				SELECT cm.id FROM components cm
				JOIN courses c ON c.id = cm.course_id
				JOIN semesters s ON s.id = c.semester_id
				WHERE s.user_id = ?
			)`
		).run(userId);
		db.prepare(
			`DELETE FROM components WHERE course_id IN (
				SELECT c.id FROM courses c
				JOIN semesters s ON s.id = c.semester_id
				WHERE s.user_id = ?
			)`
		).run(userId);
		db.prepare(
			'DELETE FROM courses WHERE semester_id IN (SELECT id FROM semesters WHERE user_id = ?)'
		).run(userId);
		db.prepare('DELETE FROM semesters WHERE user_id = ?').run(userId);
		db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
		db.prepare('DELETE FROM api_tokens WHERE user_id = ?').run(userId);
		db.prepare('DELETE FROM oauth_codes WHERE user_id = ?').run(userId);
		db.prepare(
			'DELETE FROM oauth_access_tokens WHERE grant_id IN (SELECT id FROM oauth_grants WHERE user_id = ?)'
		).run(userId);
		db.prepare('DELETE FROM oauth_grants WHERE user_id = ?').run(userId);
		db.prepare('DELETE FROM agent_changes WHERE user_id = ?').run(userId);
		// oauth_clients are dynamically registered globally (no user_id) and may be shared across accounts.
		return db.prepare('DELETE FROM users WHERE id = ?').run(userId).changes > 0;
	})();
}

export type DeleteAccountOutcome =
	| { ok: true }
	| { ok: false; status: 400 | 401 | 429; error: string };

export async function verifyAndDeleteAccount(input: {
	userId: string;
	sessionId?: string;
	currentPassword: unknown;
	limiter: AttemptLimiter;
	getPasswordHash: (userId: string) => string | null;
	deleteUser: (userId: string, guard?: DeleteUserGuard) => boolean;
	now?: number;
}): Promise<DeleteAccountOutcome> {
	const { userId, sessionId, currentPassword, limiter, getPasswordHash, deleteUser, now = Date.now() } = input;

	if (typeof currentPassword !== 'string' || currentPassword.length === 0) {
		return { ok: false, status: 400, error: 'Enter your current password' };
	}
	if (limiter.blocked(userId, now)) {
		return { ok: false, status: 429, error: 'Too many failed attempts. Wait 15 minutes' };
	}

	const stored = getPasswordHash(userId);
	if (!stored) {
		return { ok: false, status: 401, error: 'Sign in first' };
	}

	// Count the attempt before awaiting scrypt so parallel bursts cannot bypass the limit.
	limiter.record(userId, now);

	const valid =
		currentPassword.length <= MAX_PASSWORD_LENGTH &&
		(await verifyPassword(currentPassword, stored));
	if (!valid) {
		return { ok: false, status: 400, error: 'Current password is wrong' };
	}

	const deleted = deleteUser(userId, {
		expectedPasswordHash: stored,
		requireSessionId: sessionId,
		now
	});
	if (!deleted) {
		return { ok: false, status: 401, error: 'Sign in first' };
	}

	limiter.clear(userId);
	return { ok: true };
}

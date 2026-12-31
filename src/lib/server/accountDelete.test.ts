import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import { AttemptLimiter, hashPassword } from './accounts.ts';
import { deleteUserRecords, verifyAndDeleteAccount } from './accountDelete.ts';
import { closeUserStreams, notifyUserChanged, subscribeUserChanges } from './events.ts';

const HERE = dirname(fileURLToPath(import.meta.url));

/** Create an in-memory SQLite DB mirroring the production schema in db.ts (including courses.semester_id without ON DELETE CASCADE) */
function createTestDb(): Database.Database {
	const db = new Database(':memory:');
	db.pragma('foreign_keys = ON');
	db.exec(`
		CREATE TABLE users (
			id TEXT PRIMARY KEY,
			name TEXT NOT NULL,
			roll_number TEXT NOT NULL UNIQUE COLLATE NOCASE,
			password_hash TEXT NOT NULL,
			created_at INTEGER NOT NULL
		);
		CREATE TABLE sessions (
			id TEXT PRIMARY KEY,
			user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
			created_at INTEGER NOT NULL,
			expires_at INTEGER NOT NULL
		);
		CREATE TABLE semesters (
			id TEXT PRIMARY KEY,
			user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
			label TEXT NOT NULL,
			branch TEXT NOT NULL,
			semester TEXT NOT NULL,
			created_at INTEGER NOT NULL,
			is_active INTEGER NOT NULL DEFAULT 0,
			sort_order INTEGER NOT NULL
		);
		CREATE TABLE courses (
			id TEXT PRIMARY KEY,
			name TEXT NOT NULL,
			full_name TEXT NOT NULL,
			color TEXT NOT NULL,
			semester_id TEXT REFERENCES semesters(id)
		);
		CREATE TABLE components (
			id TEXT PRIMARY KEY,
			course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
			name TEXT NOT NULL,
			weight REAL NOT NULL,
			max_score REAL NOT NULL,
			score REAL,
			sort_order INTEGER NOT NULL
		);
		CREATE TABLE sub_items (
			id TEXT PRIMARY KEY,
			component_id TEXT NOT NULL REFERENCES components(id) ON DELETE CASCADE,
			name TEXT NOT NULL,
			score REAL,
			max_score REAL NOT NULL,
			sort_order INTEGER NOT NULL
		);
		CREATE TABLE api_tokens (
			id TEXT PRIMARY KEY,
			user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
			name TEXT NOT NULL,
			token_hash TEXT NOT NULL UNIQUE,
			scope TEXT NOT NULL,
			created_at INTEGER NOT NULL
		);
		CREATE TABLE oauth_clients (
			id TEXT PRIMARY KEY,
			name TEXT NOT NULL,
			redirect_uris TEXT NOT NULL,
			secret_hash TEXT,
			created_at INTEGER NOT NULL
		);
		CREATE TABLE oauth_codes (
			code_hash TEXT PRIMARY KEY,
			client_id TEXT NOT NULL REFERENCES oauth_clients(id) ON DELETE CASCADE,
			user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
			redirect_uri TEXT NOT NULL,
			code_challenge TEXT NOT NULL,
			scope TEXT NOT NULL,
			expires_at INTEGER NOT NULL
		);
		CREATE TABLE oauth_grants (
			id TEXT PRIMARY KEY,
			user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
			client_id TEXT NOT NULL REFERENCES oauth_clients(id) ON DELETE CASCADE,
			scope TEXT NOT NULL,
			refresh_hash TEXT NOT NULL UNIQUE,
			created_at INTEGER NOT NULL,
			expires_at INTEGER NOT NULL
		);
		CREATE TABLE oauth_access_tokens (
			token_hash TEXT PRIMARY KEY,
			grant_id TEXT NOT NULL REFERENCES oauth_grants(id) ON DELETE CASCADE,
			expires_at INTEGER NOT NULL
		);
		CREATE TABLE agent_changes (
			id TEXT PRIMARY KEY,
			user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
			created_at INTEGER NOT NULL,
			actor TEXT NOT NULL,
			tool TEXT NOT NULL,
			summary TEXT NOT NULL,
			undo TEXT NOT NULL
		);
	`);
	return db;
}

function seedUserWithEverything(
	db: Database.Database,
	prefix: string,
	passwordHash: string,
	clientId: string,
	now = Date.now()
): string {
	const userId = `user-${prefix}`;
	db.prepare('INSERT INTO users (id, name, roll_number, password_hash, created_at) VALUES (?, ?, ?, ?, ?)').run(
		userId,
		`Student ${prefix}`,
		`ROLL${prefix}`,
		passwordHash,
		now
	);
	db.prepare('INSERT INTO sessions (id, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)').run(
		`sess-${prefix}-1`,
		userId,
		now,
		now + 60_000
	);
	db.prepare('INSERT INTO sessions (id, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)').run(
		`sess-${prefix}-2`,
		userId,
		now,
		now + 60_000
	);
	db.prepare(
		'INSERT INTO semesters (id, user_id, label, branch, semester, created_at, is_active, sort_order) VALUES (?, ?, ?, ?, ?, ?, 1, 0)'
	).run(`sem-${prefix}`, userId, `Sem ${prefix}`, 'CSE', 'Sem 1', now);
	db.prepare('INSERT INTO courses (id, name, full_name, color, semester_id) VALUES (?, ?, ?, ?, ?)').run(
		`course-${prefix}`,
		'DSA',
		'Data Structures',
		'#22d3ee',
		`sem-${prefix}`
	);
	db.prepare(
		'INSERT INTO components (id, course_id, name, weight, max_score, score, sort_order) VALUES (?, ?, ?, ?, ?, ?, 0)'
	).run(`comp-${prefix}`, `course-${prefix}`, 'Quiz', 20, 100, 90);
	db.prepare(
		'INSERT INTO sub_items (id, component_id, name, score, max_score, sort_order) VALUES (?, ?, ?, ?, ?, 0)'
	).run(`sub-${prefix}`, `comp-${prefix}`, 'Quiz 1', 45, 50);
	db.prepare(
		'INSERT INTO api_tokens (id, user_id, name, token_hash, scope, created_at) VALUES (?, ?, ?, ?, ?, ?)'
	).run(`pat-${prefix}`, userId, 'CLI', `pat-hash-${prefix}`, 'read write', now);
	db.prepare(
		'INSERT INTO oauth_codes (code_hash, client_id, user_id, redirect_uri, code_challenge, scope, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
	).run(`code-${prefix}`, clientId, userId, 'https://app.example/cb', 'challenge', 'read', now + 60_000);
	db.prepare(
		'INSERT INTO oauth_grants (id, user_id, client_id, scope, refresh_hash, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
	).run(`grant-${prefix}`, userId, clientId, 'read write', `refresh-${prefix}`, now, now + 60_000);
	db.prepare('INSERT INTO oauth_access_tokens (token_hash, grant_id, expires_at) VALUES (?, ?, ?)').run(
		`at-${prefix}`,
		`grant-${prefix}`,
		now + 60_000
	);
	db.prepare(
		'INSERT INTO agent_changes (id, user_id, created_at, actor, tool, summary, undo) VALUES (?, ?, ?, ?, ?, ?, ?)'
	).run(`chg-${prefix}`, userId, now, 'CLI', 'set_scores', 'updated quiz', '[]');
	return userId;
}

function countRows(db: Database.Database, table: string): number {
	return (db.prepare(`SELECT COUNT(*) AS c FROM ${table}`).get() as { c: number }).c;
}

test('deleteUserRecords removes all data for the target user and leaves other users and unowned semesters untouched', async () => {
	const db = createTestDb();
	try {
		const now = Date.now();
		db.prepare('INSERT INTO oauth_clients (id, name, redirect_uris, secret_hash, created_at) VALUES (?, ?, ?, NULL, ?)').run(
			'client-1',
			'Claude',
			'["https://app.example/cb"]',
			now
		);
		// Legacy unowned semester (user_id IS NULL)
		db.prepare(
			'INSERT INTO semesters (id, user_id, label, branch, semester, created_at, is_active, sort_order) VALUES (?, NULL, ?, ?, ?, ?, 0, 0)'
		).run('sem-unowned', 'Legacy Sem', 'CSE', 'Sem 1', now);
		db.prepare('INSERT INTO courses (id, name, full_name, color, semester_id) VALUES (?, ?, ?, ?, ?)').run(
			'course-unowned',
			'OLD',
			'Legacy Course',
			'#a78bfa',
			'sem-unowned'
		);

		const hashA = await hashPassword('password-alpha');
		const hashB = await hashPassword('password-bravo');
		const userA = seedUserWithEverything(db, 'A', hashA, 'client-1', now);
		const userB = seedUserWithEverything(db, 'B', hashB, 'client-1', now);

		assert.equal(deleteUserRecords(db, userA), true);
		assert.equal(deleteUserRecords(db, userA), false);

		// Only userB (plus the unowned legacy semester & course) remains
		assert.equal(countRows(db, 'users'), 1);
		assert.equal(countRows(db, 'sessions'), 2);
		assert.equal(countRows(db, 'semesters'), 2);
		assert.equal(countRows(db, 'courses'), 2);
		assert.equal(countRows(db, 'components'), 1);
		assert.equal(countRows(db, 'sub_items'), 1);
		assert.equal(countRows(db, 'api_tokens'), 1);
		assert.equal(countRows(db, 'oauth_codes'), 1);
		assert.equal(countRows(db, 'oauth_grants'), 1);
		assert.equal(countRows(db, 'oauth_access_tokens'), 1);
		assert.equal(countRows(db, 'agent_changes'), 1);
		assert.equal(countRows(db, 'oauth_clients'), 1);

		const remainingUser = db.prepare('SELECT id FROM users').get() as { id: string };
		assert.equal(remainingUser.id, userB);
		const unownedCourse = db.prepare('SELECT id FROM courses WHERE id = ?').get('course-unowned');
		assert.ok(unownedCourse);
	} finally {
		db.close();
	}
});

test('deleteUserRecords rolls back atomically if an error occurs mid-deletion', async () => {
	const db = createTestDb();
	try {
		const now = Date.now();
		db.prepare('INSERT INTO oauth_clients (id, name, redirect_uris, secret_hash, created_at) VALUES (?, ?, ?, NULL, ?)').run(
			'client-1',
			'Claude',
			'["https://app.example/cb"]',
			now
		);
		const hash = await hashPassword('atomic-pass');
		const userId = seedUserWithEverything(db, 'A', hash, 'client-1', now);

		db.exec(`
			CREATE TRIGGER abort_user_delete BEFORE DELETE ON users
			BEGIN
				SELECT RAISE(ABORT, 'simulated failure');
			END;
		`);

		assert.throws(() => deleteUserRecords(db, userId), /simulated failure/);

		// Every single table must still have its rows intact
		assert.equal(countRows(db, 'users'), 1);
		assert.equal(countRows(db, 'sessions'), 2);
		assert.equal(countRows(db, 'semesters'), 1);
		assert.equal(countRows(db, 'courses'), 1);
		assert.equal(countRows(db, 'components'), 1);
		assert.equal(countRows(db, 'sub_items'), 1);
		assert.equal(countRows(db, 'api_tokens'), 1);
		assert.equal(countRows(db, 'oauth_codes'), 1);
		assert.equal(countRows(db, 'oauth_grants'), 1);
		assert.equal(countRows(db, 'oauth_access_tokens'), 1);
		assert.equal(countRows(db, 'agent_changes'), 1);
	} finally {
		db.close();
	}
});

test('verifyAndDeleteAccount requires the right password, rate-limits bursts, and enforces session/password guards', async () => {
	const db = createTestDb();
	try {
		const now = 10_000;
		db.prepare('INSERT INTO oauth_clients (id, name, redirect_uris, secret_hash, created_at) VALUES (?, ?, ?, NULL, ?)').run(
			'client-1',
			'Claude',
			'["https://app.example/cb"]',
			now
		);
		const hash = await hashPassword('my-secret-pass');
		const userId = seedUserWithEverything(db, 'A', hash, 'client-1', now);
		const limiter = new AttemptLimiter(2, 60_000);
		const getPasswordHash = (id: string) =>
			(db.prepare('SELECT password_hash FROM users WHERE id = ?').get(id) as { password_hash: string } | undefined)
				?.password_hash ?? null;
		const del = (id: string, guard?: Parameters<typeof deleteUserRecords>[2]) => deleteUserRecords(db, id, guard);

		// Missing / empty password rejected without counting against limiter
		const empty = await verifyAndDeleteAccount({
			userId,
			sessionId: 'sess-A-1',
			currentPassword: '',
			limiter,
			getPasswordHash,
			deleteUser: del,
			now
		});
		assert.deepEqual(empty, { ok: false, status: 400, error: 'Enter your current password' });

		// Parallel burst cannot bypass the limiter (limit 2, 10 concurrent attempts with correct password last)
		const burst = await Promise.all([
			...Array.from({ length: 9 }, (_, i) =>
				verifyAndDeleteAccount({
					userId,
					sessionId: 'sess-A-1',
					currentPassword: `wrong-${i}`,
					limiter,
					getPasswordHash,
					deleteUser: del,
					now: now + 10
				})
			),
			verifyAndDeleteAccount({
				userId,
				sessionId: 'sess-A-1',
				currentPassword: 'my-secret-pass',
				limiter,
				getPasswordHash,
				deleteUser: del,
				now: now + 10
			})
		]);
		assert.equal(burst.filter((r) => !r.ok && r.status === 400).length, 2);
		assert.equal(burst.filter((r) => !r.ok && r.status === 429).length, 8);
		assert.equal(countRows(db, 'users'), 1);

		// Mid-flight password change aborts deletion inside the transaction
		const newHash = await hashPassword('changed-mid-flight');
		const staleHashResult = await verifyAndDeleteAccount({
			userId,
			sessionId: 'sess-A-1',
			currentPassword: 'my-secret-pass',
			limiter: new AttemptLimiter(5, 60_000),
			getPasswordHash: (id) => {
				const oldHash = getPasswordHash(id);
				// Simulate password rotation before deletion runs
				db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(newHash, id);
				return oldHash;
			},
			deleteUser: del,
			now: now + 100
		});
		assert.deepEqual(staleHashResult, { ok: false, status: 401, error: 'Sign in first' });
		assert.equal(countRows(db, 'users'), 1);

		// Mid-flight session revocation aborts deletion inside the transaction
		const staleSessionResult = await verifyAndDeleteAccount({
			userId,
			sessionId: 'sess-revoked',
			currentPassword: 'changed-mid-flight',
			limiter: new AttemptLimiter(5, 60_000),
			getPasswordHash,
			deleteUser: del,
			now: now + 200
		});
		assert.deepEqual(staleSessionResult, { ok: false, status: 401, error: 'Sign in first' });
		assert.equal(countRows(db, 'users'), 1);

		// Valid password + valid active session deletes the account completely
		const success = await verifyAndDeleteAccount({
			userId,
			sessionId: 'sess-A-1',
			currentPassword: 'changed-mid-flight',
			limiter: new AttemptLimiter(5, 60_000),
			getPasswordHash,
			deleteUser: del,
			now: now + 300
		});
		assert.deepEqual(success, { ok: true });
		assert.equal(countRows(db, 'users'), 0);
		assert.equal(countRows(db, 'courses'), 0);
		assert.equal(countRows(db, 'sessions'), 0);
		assert.equal(countRows(db, 'api_tokens'), 0);
		assert.equal(countRows(db, 'oauth_grants'), 0);
		assert.equal(countRows(db, 'agent_changes'), 0);

		// Attempting again for the deleted user returns 401
		const gone = await verifyAndDeleteAccount({
			userId,
			sessionId: 'sess-A-1',
			currentPassword: 'changed-mid-flight',
			limiter: new AttemptLimiter(5, 60_000),
			getPasswordHash,
			deleteUser: del,
			now: now + 400
		});
		assert.deepEqual(gone, { ok: false, status: 401, error: 'Sign in first' });
	} finally {
		db.close();
	}
});

test('deleteUserRecords covers every table in db.ts transitively owned by users(id)', () => {
	const dbSource = readFileSync(resolve(HERE, 'db.ts'), 'utf8');
	const deleteSource = readFileSync(resolve(HERE, 'accountDelete.ts'), 'utf8');

	// Build parent -> child FK graph across CREATE TABLE and addColumnIfMissing definitions
	const childrenByParent = new Map<string, Set<string>>();
	const link = (parent: string, child: string) => {
		let set = childrenByParent.get(parent);
		if (!set) childrenByParent.set(parent, (set = new Set()));
		set.add(child);
	};

	for (const match of dbSource.matchAll(/CREATE TABLE IF NOT EXISTS\s+(\w+)\s*\(([\s\S]*?)\);/g)) {
		const table = match[1];
		for (const ref of match[2].matchAll(/REFERENCES\s+(\w+)\s*\(/gi)) link(ref[1], table);
	}
	for (const match of dbSource.matchAll(
		/addColumnIfMissing\s*\(\s*db\s*,\s*'(\w+)'[\s\S]*?REFERENCES\s+(\w+)\s*\(/gi
	)) {
		link(match[2], match[1]);
	}

	// Traverse everything reachable from users
	const owned = new Set<string>(['users']);
	const queue = ['users'];
	while (queue.length > 0) {
		const current = queue.shift()!;
		for (const child of childrenByParent.get(current) ?? []) {
			if (!owned.has(child)) {
				owned.add(child);
				queue.push(child);
			}
		}
	}

	assert.ok(owned.size >= 11, `expected all user-owned tables in db.ts, found: ${[...owned].join(', ')}`);
	for (const table of owned) {
		assert.match(
			deleteSource,
			new RegExp(`DELETE FROM\\s+${table}\\b`),
			`accountDelete.ts must explicitly delete from ${table}`
		);
	}
});

test('closeUserStreams closes only the target user listeners and stops future notifications', () => {
	let aChanges = 0;
	let aCloses = 0;
	let bChanges = 0;
	let bCloses = 0;

	const unsubA1 = subscribeUserChanges(
		'sse-user-a',
		() => aChanges++,
		() => aCloses++
	);
	const unsubA2 = subscribeUserChanges(
		'sse-user-a',
		() => aChanges++,
		() => aCloses++
	);
	const unsubB = subscribeUserChanges(
		'sse-user-b',
		() => bChanges++,
		() => bCloses++
	);

	try {
		notifyUserChanged('sse-user-a');
		assert.equal(aChanges, 2);

		closeUserStreams('sse-user-a');
		assert.equal(aCloses, 2);
		assert.equal(bCloses, 0);

		notifyUserChanged('sse-user-a');
		notifyUserChanged('sse-user-b');
		assert.equal(aChanges, 2);
		assert.equal(bChanges, 1);

		unsubA1();
		unsubA2();
	} finally {
		unsubB();
	}
});

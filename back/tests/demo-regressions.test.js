import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { authorize } from '../src/middlewares/roleMiddleware.js';

async function load(relative, dependencies) {
  const context = vm.createContext({ console, Date, JSON, Error, Number, String });
  const source = await readFile(new URL(relative, import.meta.url), 'utf8');
  const module = new vm.SourceTextModule(source, { context });
  await module.link((specifier) => {
    const values = dependencies[specifier];
    assert.ok(values, `Unexpected dependency: ${specifier}`);
    return new vm.SyntheticModule(Object.keys(values), function () {
      for (const [key, value] of Object.entries(values)) this.setExport(key, value);
    }, { context });
  });
  await module.evaluate();
  return module.namespace;
}

test('custom admin role cannot bypass superadmin-only authorization', () => {
  let status;
  const response = { status(code) { status = code; return this; }, json() {} };
  authorize('superadmin')({ user: { role: 'student', adminRoles: [{ permissions: {} }] } }, response, () => { status = 200; });
  assert.equal(status, 403);
});

async function eventService(event, calls) {
  return load('../src/modules/events/events.service.js', {
    './events.repository.js': {
      findById: async () => event,
      remove: async (id) => calls.push(['remove', id]),
      update: async (id, data) => calls.push(['update', id, data]),
    },
    '../activityLogs/activityLogs.service.js': { logActivity() {} },
  });
}
test('organizer can delete own event, with numeric or string IDs', async () => {
  const calls = [];
  const service = await eventService({ organizerId: 7 }, calls);
  await service.deleteEvent(5, { id: '7', role: 'organizer' });
  assert.deepEqual(calls, [['remove', 5]]);
});
test('organizer cannot delete someone else’s event', async () => {
  const calls = [];
  const service = await eventService({ organizerId: 8 }, calls);
  await assert.rejects(service.deleteEvent(5, { id: 7, role: 'organizer' }), { statusCode: 403 });
  assert.equal(calls.length, 0);
});
test('draft publication validates ownership and submits for approval', async () => {
  const calls = [];
  const event = { organizerId: 7, status: 'draft', title: 'Demo event', description: 'A valid event description', date: '2099-01-01', location: 'Campus', category: 'workshop', maxParticipants: 10 };
  const service = await eventService(event, calls);
  assert.equal(typeof service.publishEvent, 'function');
  await assert.rejects(service.publishEvent(5, { id: 8, role: 'organizer' }), { statusCode: 403 });
  await service.publishEvent(5, { id: 7, role: 'organizer' });
  assert.equal(calls[0][2].status, 'pending');
});

test('saving a draft preserves local time for the MySQL driver', async () => {
  let saved;
  const service = await load('../src/modules/events/events.service.js', {
    './events.repository.js': { create: async (data) => { saved = data; return 1; }, findById: async () => saved },
    '../activityLogs/activityLogs.service.js': { logActivity() {} },
  });
  await service.saveDraft({ date: '2026-11-30T14:45', organizerId: 1 });
  assert.ok(saved.date instanceof Date);
  assert.equal(saved.date.getHours(), 14);
  assert.equal(saved.date.getMinutes(), 45);
});

test('invalid and already-published drafts are rejected without writes', async () => {
  for (const event of [{ organizerId: 7, status: 'approved' }, { organizerId: 7, status: 'draft', title: 'Untitled Draft' }]) {
    const calls = [];
    const service = await eventService(event, calls);
    await assert.rejects(service.publishEvent(1, { id: 7 }), { statusCode: event.status === 'draft' ? 400 : 409 });
    assert.equal(calls.length, 0);
  }
});

test('new events cannot bypass approval through a submitted status', async () => {
  let saved;
  const service = await load('../src/modules/events/events.service.js', {
    './events.repository.js': { create: async (data) => { saved = data; return 1; }, findById: async () => saved },
    '../activityLogs/activityLogs.service.js': { logActivity() {} },
  });
  await service.createEvent({ title: 'Demo', organizerId: 7, status: 'approved' });
  assert.equal(saved.status, 'pending');
});

async function authService(user) {
  return load('../src/modules/auth/auth.service.js', {
    './auth.repository.js': { findByEmail: async () => user, findById: async () => user, updateRole: async () => {} },
    '../../utils/jwt.js': { generateToken: () => 'mock-token' },
    '../../utils/password.js': { hashPassword: async () => 'hash', comparePassword: async () => true },
    '../activityLogs/activityLogs.service.js': { logActivity() {} },
  });
}
test('suspended and unverified accounts cannot log in', async () => {
  for (const user of [{ status: 'suspended', isVerified: 1 }, { status: 'active', isVerified: 0, otp: '123456' }]) {
    const service = await authService(user);
    await assert.rejects(service.login({ email: 'test@example.test', password: 'test' }), { statusCode: 403 });
  }
});

test('existing non-OTP registration remains usable', async () => {
  const service = await authService({ id: 1, role: 'student', status: 'active', isVerified: 0, otp: null });
  assert.equal((await service.login({})).token, 'mock-token');
});

test('authentication reloads role and rejects suspended/deleted users', async () => {
  for (const account of [null, { id: 1, role: 'student', status: 'suspended' }, { id: 1, role: 'student', status: 'active' }]) {
    const middleware = await load('../src/middlewares/authMiddleware.js', {
      '../utils/jwt.js': { verifyToken: () => ({ id: 1, role: 'superadmin' }) },
      '../utils/response.js': { error: (res, message, status) => { res.code = status; } },
      '../config/database.js': { default: { query: async (sql) => [sql.includes('FROM users') ? (account ? [account] : []) : []] } },
    });
    const req = { headers: { authorization: 'Bearer mock' } };
    const res = {};
    await middleware.authenticate(req, res, () => { res.code = 200; });
    assert.equal(res.code, account?.status === 'active' ? 200 : 401);
    if (res.code === 200) assert.equal(req.user.role, 'student');
  }
});

test('achievement updates reject unexpected SQL column names', async () => {
  const repo = await load('../src/modules/achievements/achievements.repository.js', {
    '../../config/database.js': { default: { query: async () => { throw new Error('Unexpected database write'); } } },
  });
  await assert.rejects(repo.update(1, { 'name = NULL --': 'x' }), { statusCode: 400 });
});
test('admin cannot accidentally switch into a student account', async () => {
  const service = await authService({ id: 1, role: 'superadmin' });
  await assert.rejects(service.switchRole(1), { statusCode: 403 });
});
test('verified active students can still log in and switch to organizer', async () => {
  const service = await authService({ id: 1, role: 'student', status: 'active', isVerified: 1 });
  assert.equal((await service.login({})).token, 'mock-token');
  assert.equal((await service.switchRole(1)).user.role, 'organizer');
});
test('admin creation uses the migrated verification column and valid role', async () => {
  const calls = [];
  const repo = await load('../src/modules/admin/admin.repository.js', {
    '../../config/database.js': { default: { query: async (sql, values) => { calls.push([sql, values]); return sql.startsWith('INSERT') ? [{ insertId: 1 }] : [[]]; } } },
  });
  await repo.createAdminUser({ username: 'test', email: 'test@example.test', password: 'hash', fullName: 'Test' });
  const [sql, values] = calls.at(-1);
  assert.match(sql, /isVerified/);
  assert.ok(['superadmin', 'developer', 'coordinator'].includes(values[4]));
});

test('coordinator cannot promote an account to superadmin', async () => {
  const service = await load('../src/modules/users/users.service.js', {
    './users.repository.js': { findById: async () => ({ id: 5, role: 'student' }), update: async () => {} },
    '../achievements/achievements.service.js': { checkAndGrant: async () => {} },
    '../../utils/password.js': { hashPassword: async () => 'hash' },
    '../../config/database.js': { default: {} },
  });
  await assert.rejects(service.updateUserRole(5, 'superadmin', { id: 2, role: 'coordinator' }), { statusCode: 403 });
});

test('attendance transaction rolls back failures and prevents repeat XP', async () => {
  for (const mode of ['success', 'missed', 'duplicate', 'failure']) {
    const calls = [];
    const connection = {
      beginTransaction: async () => calls.push('begin'),
      commit: async () => calls.push('commit'),
      rollback: async () => calls.push('rollback'),
      release: () => calls.push('release'),
      query: async (sql) => {
        calls.push(sql);
        if (sql.includes('FROM registrations')) return [[{ id: 1, status: mode === 'duplicate' ? 'Attended' : 'Registered' }]];
        if (sql.includes('FROM past_event_history')) return [mode === 'missed' ? [{ attended: 0, xpEarned: 0 }] : []];
        if (sql.includes('FROM users')) return [[{ xp: 80, level: 1 }]];
        if (mode === 'failure' && sql.startsWith('INSERT')) throw new Error('Database failure');
        return [{ insertId: 1, affectedRows: 1 }];
      },
    };
    const repo = await load('../src/modules/attendance/attendance.repository.js', {
      '../../config/database.js': { default: { getConnection: async () => connection } },
    });
    assert.equal(typeof repo.recordAttendance, 'function');
    if (mode === 'success' || mode === 'missed') {
      const result = await repo.recordAttendance(1, 2, true);
      assert.equal(result.xpEarned, 50);
      assert.equal(result.leveledUp, true);
      assert.ok(calls.includes('commit'));
    } else {
      await assert.rejects(repo.recordAttendance(1, 2, true));
      assert.ok(calls.includes('rollback'));
      assert.ok(!calls.includes('commit'));
      if (mode === 'duplicate') assert.ok(!calls.some((sql) => sql.startsWith('UPDATE users')));
    }
    assert.equal(calls.at(-1), 'release');
  }
});

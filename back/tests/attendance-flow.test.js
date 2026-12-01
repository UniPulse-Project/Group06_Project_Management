import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
async function load(file, deps) {
  const context = vm.createContext({ console, Date, JSON, Error, Number, String, Set });
  const mod = new vm.SourceTextModule(await readFile(new URL('../src/' + file, import.meta.url), 'utf8'), { context });
  await mod.link(name => {
    assert.ok(deps[name], `Missing dependency ${name}`);
    return new vm.SyntheticModule(Object.keys(deps[name]), function () {
      for (const [key, value] of Object.entries(deps[name])) this.setExport(key, value);
    }, { context });
  });
  await mod.evaluate(); return mod.namespace;
}
test('registration transaction rejects full, duplicate, past, unapproved and own events without inserting', async () => {
  for (const mode of ['full', 'duplicate', 'past', 'pending', 'own', 'success', 'failure']) {
    const calls = [];
    const connection = {
      beginTransaction: async () => calls.push('begin'), commit: async () => calls.push('commit'),
      rollback: async () => calls.push('rollback'), release: () => calls.push('release'),
      query: async (sql) => {
        calls.push(sql);
        if (sql.includes('FROM events')) return [[{ id: 1, organizerId: mode === 'own' ? 2 : 3, title: 'Demo', status: mode === 'pending' ? 'pending' : 'approved', date: new Date(mode === 'past' ? '2000-01-01' : '2099-01-01'), maxParticipants: 1 }]];
        if (sql.includes('COUNT(*)')) return [[{ count: mode === 'full' ? 1 : 0 }]];
        if (sql.includes('FROM registrations')) return [mode === 'duplicate' ? [{ id: 1 }] : []];
        if (mode === 'failure') throw new Error('write failure');
        return [{ insertId: 10 }];
      },
    };
    const repo = await load('modules/registrations/registrations.repository.js', { '../../config/database.js': { default: { getConnection: async () => connection } } });
    assert.equal(typeof repo.createWithCapacityLock, 'function');
    if (mode === 'success') {
      assert.equal((await repo.createWithCapacityLock(2, 1)).registrationId, 10);
      assert.ok(calls.includes('commit'));
      assert.match(calls.find(x => x.includes('FROM events')), /FOR UPDATE/);
    } else {
      await assert.rejects(repo.createWithCapacityLock(2, 1));
      assert.ok(calls.includes('rollback'));
      assert.ok(!calls.includes('commit'));
      if (mode !== 'failure') assert.ok(!calls.some(x => x.startsWith('INSERT')));
    }
    assert.equal(calls.at(-1), 'release');
  }
});
test('attendance stays registered through closing boundary and never expires a pending event', async () => {
  const { attendanceStatus } = await import('../src/utils/attendanceWindow.js');
  const event = { status: 'approved', date: '2026-12-01T00:00:00Z' };
  assert.equal(attendanceStatus('Registered', event, 2, Date.parse('2026-12-01T02:00:00Z')), 'Registered');
  assert.equal(attendanceStatus('Registered', event, 2, Date.parse('2026-12-01T02:00:01Z')), 'Missing');
  assert.equal(attendanceStatus('Attended', event, 2, Date.parse('2026-12-02T00:00:00Z')), 'Attended');
  assert.equal(attendanceStatus('Registered', { ...event, status: 'pending' }, 2, Date.parse('2026-12-02T00:00:00Z')), 'Registered');
});
test('roster access permits owner and event managers but rejects unrelated organizers and normal students', async () => {
  const { canManageAttendance } = await import('../src/utils/attendanceAccess.js');
  const event = { organizerId: 3 };
  assert.equal(canManageAttendance({ id: '3', role: 'organizer' }, event), true);
  assert.equal(canManageAttendance({ id: 4, role: 'organizer' }, event), false);
  assert.equal(canManageAttendance({ id: 4, role: 'student' }, event), false);
  assert.equal(canManageAttendance({ id: 4, role: 'superadmin' }, event), true);
  assert.equal(canManageAttendance({ id: 4, role: 'student', adminRoles: [{ permissions: { events: ['manage'] } }] }, event), true);
  assert.equal(canManageAttendance({ id: 4, role: 'student', adminRoles: [{ permissions: { users: ['manage'] } }] }, event), false);
});

async function registrationService(overrides = {}) {
  const access = await import('../src/utils/attendanceAccess.js');
  const window = await import('../src/utils/attendanceWindow.js');
  return load('modules/registrations/registrations.service.js', {
    '../../config/env.js': { default: { checkin: { opensHoursBefore: 168, closesHoursAfter: 2 } } },
    '../../utils/attendanceAccess.js': access,
    '../../utils/attendanceWindow.js': window,
    './checkinEmail.js': { sendCheckinEmails: async () => ({ sent: 1, failed: 0 }) },
    './registrations.repository.js': { createWithCapacityLock: async () => ({ registrationId: 4, event: { title: 'Demo' } }), findByEvent: async () => [] },
    '../events/events.repository.js': { findById: async () => ({ id: 1, organizerId: 3, status: 'approved', date: new Date() }) },
    '../achievements/achievements.service.js': { checkAndGrant: async () => {} },
    '../activityLogs/activityLogs.service.js': { logActivity: async () => {} },
    ...overrides,
  });
}
test('a committed registration returns without waiting for a stuck optional badge service', async () => {
  const service = await registrationService({ '../achievements/achievements.service.js': { checkAndGrant: () => new Promise(() => {}) } });
  const result = await Promise.race([service.registerForEvent(2, 1), new Promise((_, reject) => setTimeout(() => reject(Error('registration response blocked by badge')), 200))]);
  assert.equal(result.id, 4);
  assert.equal(result.status, 'Registered');
});
test('roster, code, profile and email operations all reject an unrelated organizer before reading private data', async () => {
  const service = await registrationService({ './registrations.repository.js': {} });
  const actor = { id: 4, role: 'organizer' };
  for (const operation of [() => service.getEventRegistrations(1, actor), () => service.getAttendeeProfile(1, 2, actor), () => service.getCheckinSharing(1, actor), () => service.emailCheckinCode(1, actor)]) {
    await assert.rejects(operation(), { statusCode: 403 });
  }
});
test('a second email request cannot overlap a running batch for the same event', async () => {
  let release, started;
  const begun = new Promise(resolve => { started = resolve; });
  const service = await registrationService({
    './registrations.repository.js': { findCheckinCode: async () => '123456', findRecipientEmails: async () => ['test@example.test'] },
    './checkinEmail.js': { sendCheckinEmails: () => { started(); return new Promise(resolve => { release = resolve; }); } },
  });
  const actor = { id: 3, role: 'organizer' };
  const first = service.emailCheckinCode(1, actor);
  await begun;
  await assert.rejects(service.emailCheckinCode(1, actor), { statusCode: 409 });
  release({ sent: 1, failed: 0 });
  assert.equal((await first).sent, 1);
});

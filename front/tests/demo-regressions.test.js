import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveAssetUrl, resolveApiUrl } from '../src/services/urls.js';
import { toLocalDateTime, removeEvent } from '../src/utils/demo.js';
import { hasAdminAccess, registrationBlock, eventCardProps } from '../src/utils/eventFlow.js';

test('ordinary users have no admin access; assigned administrators do', () => {
  assert.equal(hasAdminAccess(null), false);
  assert.equal(hasAdminAccess({ role: 'student' }), false);
  assert.equal(hasAdminAccess({ role: 'organizer', adminRoles: [] }), false);
  assert.equal(hasAdminAccess({ role: 'superadmin' }), true);
  assert.equal(hasAdminAccess({ role: 'student', adminRoles: [{ id: 1 }] }), true);
});
test('registration UI blocks full, expired, pending and own events', () => {
  const event = { date: '2099-01-01', status: 'approved', maxParticipants: 1, registeredCount: 0, organizerId: 3 };
  assert.equal(registrationBlock(event, { id: 2 }), '');
  assert.equal(registrationBlock({ ...event, registeredCount: 1 }, { id: 2 }), 'Event full');
  assert.equal(registrationBlock({ ...event, date: '2000-01-01' }, { id: 2 }), 'Registration closed');
  assert.equal(registrationBlock({ ...event, status: 'pending' }, { id: 2 }), 'Not open for registration');
  assert.equal(registrationBlock(event, { id: '3' }), 'Your event');
});
test('event card activation preserves nested links and supports the keyboard', () => {
  const paths = [];
  const props = eventCardProps(path => paths.push(path), 7, 'Workshop');
  props.onClick({ target: { closest: () => ({ tagName: 'A' }) } });
  assert.equal(paths.length, 0);
  props.onClick({ target: { closest: () => null } });
  const target = {};
  let prevented = false;
  props.onKeyDown({ target, currentTarget: target, key: 'Enter', preventDefault: () => { prevented = true; } });
  assert.deepEqual(paths, ['/events/7', '/events/7']);
  assert.equal(prevented, true);
});

test('API defaults to same-origin proxy and accepts deployment override', () => {
  assert.equal(resolveApiUrl(), '/api');
  assert.equal(resolveApiUrl(' https://demo.test/api/ '), 'https://demo.test/api');
});
test('uploaded and external images resolve on phones and deployments', () => {
  assert.equal(resolveAssetUrl('/uploads/a.png', '/api'), '/uploads/a.png');
  assert.equal(resolveAssetUrl('/uploads/a.png', 'https://api.test/api'), 'https://api.test/uploads/a.png');
  assert.equal(resolveAssetUrl('https://images.test/a.jpg', '/api'), 'https://images.test/a.jpg');
  assert.equal(resolveAssetUrl('', '/api'), '');
});
test('deleted event disappears for both ID shapes and string/number types', () => {
  assert.deepEqual(removeEvent([{ id: 1 }, { _id: '1' }, { id: 2 }], '1'), [{ id: 2 }]);
});
test('date input keeps local wall clock time', () => {
  const date = new Date(2026, 10, 30, 14, 45);
  assert.equal(toLocalDateTime(date.toISOString()), '2026-11-30T14:45');
  assert.equal(toLocalDateTime('invalid'), '');
});

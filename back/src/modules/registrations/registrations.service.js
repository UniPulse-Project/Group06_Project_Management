import env from '../../config/env.js';
import { canManageAttendance } from '../../utils/attendanceAccess.js';
import { attendanceStatus, checkinWindow } from '../../utils/attendanceWindow.js';
import { sendCheckinEmails } from './checkinEmail.js';
import * as registrationsRepository from './registrations.repository.js';
import * as eventsRepository from '../events/events.repository.js';
import { checkAndGrant } from '../achievements/achievements.service.js';
import { logActivity } from '../activityLogs/activityLogs.service.js';

export const registerForEvent = async (userId, eventId) => {
  const { registrationId, event } = await registrationsRepository.createWithCapacityLock(userId, eventId);
  // Badges and logging must not delay or change the committed registration response.
  void (async () => { try {
    await checkAndGrant(userId, 'register_1_event');
    await checkAndGrant(userId, 'explore_3_categories');
    await checkAndGrant(userId, 'book_5_events');
    await logActivity(userId, 'register_event', JSON.stringify({ eventId, eventTitle: event.title }));
  } catch { console.error('Could not update registration badges or activity'); } })();
  return { id: registrationId, userId, eventId: Number(eventId), status: 'Registered' };
};
export const checkRegistration = async (eventId, userId) => {
  const reg = await registrationsRepository.findByUserAndEvent(userId, eventId);
  return { registered: !!reg };
};

export const getMyRegistrations = async (userId) => {
  return registrationsRepository.findByUser(userId);
};

const authorizedEvent = async (eventId, user) => {
  const event = await eventsRepository.findById(eventId);
  if (!event) throw Object.assign(new Error('Event not found'), { statusCode: 404 });
  if (!canManageAttendance(user, event)) throw Object.assign(new Error('Not authorized to view these attendees'), { statusCode: 403 });
  return event;
};

export const getEventRegistrations = async (eventId, user) => {
  const event = await authorizedEvent(eventId, user);
  const rows = await registrationsRepository.findByEvent(eventId);
  const attendees = rows.map(row => ({ ...row, status: attendanceStatus(row.status, event, env.checkin.closesHoursAfter) }));
  const summary = { total: attendees.length, attended: 0, missing: 0, registered: 0 };
  for (const row of attendees) {
    const key = { Attended: 'attended', Missing: 'missing', Registered: 'registered' }[row.status];
    if (key) summary[key]++;
  }
  return { event, summary, attendees };
};

export const getAttendeeProfile = async (eventId, userId, user) => {
  await authorizedEvent(eventId, user);
  const profile = await registrationsRepository.findAttendeeProfile(eventId, userId);
  if (!profile) throw Object.assign(new Error('Attendee not found'), { statusCode: 404 });
  return profile;
};

export const getCheckinSharing = async (eventId, user) => {
  const event = await authorizedEvent(eventId, user);
  if (event.status !== 'approved') throw Object.assign(new Error('Check-in is only available for approved events'), { statusCode: 400 });
  const window = checkinWindow(event, env.checkin);
  if (!Number.isFinite(window.closesAt) || Date.now() > window.closesAt) throw Object.assign(new Error('Check-in has closed'), { statusCode: 400 });
  const code = await registrationsRepository.findCheckinCode(eventId);
  if (!/^\d{6}$/.test(String(code))) throw Object.assign(new Error('No valid check-in code is available'), { statusCode: 409 });
  const emails = await registrationsRepository.findRecipientEmails(eventId);
  return { code, recipientCount: emails.length, ...window };
};

const sendingEvents = new Set();
export const emailCheckinCode = async (eventId, user) => {
  const event = await authorizedEvent(eventId, user);
  const key = String(eventId);
  if (sendingEvents.has(key)) throw Object.assign(new Error('An email batch is already being sent for this event'), { statusCode: 409 });
  sendingEvents.add(key);
  try {
    const sharing = await getCheckinSharing(eventId, user);
    const emails = await registrationsRepository.findRecipientEmails(eventId);
    if (!emails.length) return { sent: 0, failed: 0 };
    return await sendCheckinEmails(emails, event, sharing.code, sharing);
  } finally { sendingEvents.delete(key); }
};

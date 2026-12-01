import { attendanceStatus } from '../../utils/attendanceWindow.js';
import * as attendanceRepository from './attendance.repository.js';
import { checkAndGrant } from '../achievements/achievements.service.js';
import env from '../../config/env.js';

const HOUR_MS = 60 * 60 * 1000;

const assertCheckinWindow = (event) => {
  const eventTime = new Date(event.date).getTime();
  if (!Number.isFinite(eventTime)) {
    throw Object.assign(new Error('This event does not have a valid date.'), { statusCode: 400 });
  }

  const opensAt = eventTime - env.checkin.opensHoursBefore * HOUR_MS;
  const closesAt = eventTime + env.checkin.closesHoursAfter * HOUR_MS;
  const now = Date.now();

  if (now < opensAt || now > closesAt) {
    throw Object.assign(new Error('Check-in is not open for this event right now.'), { statusCode: 400 });
  }
};

const recordCheckIn = async (userId, event) => {
  if (event.status !== 'approved') {
    throw Object.assign(new Error('Check-in is only available for approved events.'), { statusCode: 400 });
  }
  if (Number(event.organizerId) === Number(userId)) throw Object.assign(new Error('Organizers cannot earn attendance for their own event'), { statusCode: 403 });
  assertCheckinWindow(event);

  const { xpEarned, leveledUp } = await attendanceRepository.recordAttendance(userId, event.id, true);

  try {
    if (leveledUp) {
      await checkAndGrant(userId, 'level_5');
      await checkAndGrant(userId, 'level_10');
    }
    await checkAndGrant(userId, 'attend_3_events');
  } catch {
    // Attendance and XP are already committed; optional badges must not report a failed check-in.
    console.error('Could not update attendance achievements');
  }

  return { xpEarned, leveledUp };
};

export const checkIn = async (userId, eventId, code) => {
  const event = await attendanceRepository.findEventById(eventId);
  if (!event) {
    const err = new Error('Event not found');
    err.statusCode = 404;
    throw err;
  }
  if (!code || String(event.checkin_code) !== String(code)) {
    throw Object.assign(new Error('A valid check-in code is required for this event.'), { statusCode: 400 });
  }
  return recordCheckIn(userId, event);
};

export const checkInByCode = async (userId, code) => {
  const event = await attendanceRepository.findByCheckinCode(code);
  if (!event) {
    const err = new Error('Invalid check-in code');
    err.statusCode = 404;
    throw err;
  }
  return recordCheckIn(userId, event);
};

export const getUserHistory = async (userId) => {
  const registrations = await attendanceRepository.getRegistrationsWithStatus(userId);

  return registrations.map((r) => {
    const displayStatus = attendanceStatus(r.status, { date: r.date, status: r.eventStatus }, env.checkin.closesHoursAfter);

    return {
      id: r.id,
      registrationId: r.id,
      eventId: r.eventId,
      title: r.title,
      description: r.description,
      date: r.date,
      location: r.location,
      category: r.category,
      image: r.image,
      status: displayStatus,
      attendedAt: r.attended_at,
      registeredAt: r.registeredAt,
      eventStatus: r.eventStatus,
    };
  });
};

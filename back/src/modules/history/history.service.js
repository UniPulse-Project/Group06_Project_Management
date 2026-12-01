import * as historyRepository from './history.repository.js';
import * as registrationsRepository from '../registrations/registrations.repository.js';
import * as eventsRepository from '../events/events.repository.js';
import * as attendanceRepository from '../attendance/attendance.repository.js';
import { checkAndGrant } from '../achievements/achievements.service.js';

export const getUpcomingEvents = async (userId) => {
  return historyRepository.findUpcomingByUser(userId);
};

export const getPastHistory = async (userId) => {
  await historyRepository.expireUserUpcomingEvents(userId);
  return historyRepository.findPastByUser(userId);
};

export const markAttendance = async (registrationId, organizerId, attended) => {
  const registration = await registrationsRepository.findById(registrationId);
  if (!registration) {
    const err = new Error('Registration not found');
    err.statusCode = 404;
    throw err;
  }
  const event = await eventsRepository.findById(registration.eventId);
  if (!event || Number(event.organizerId) !== Number(organizerId)) {
    const err = new Error('Not authorized to mark attendance for this event');
    err.statusCode = 403;
    throw err;
  }
  if (typeof attended !== 'boolean') throw Object.assign(new Error('attended must be true or false'), { statusCode: 400 });
  if (event.status !== 'approved') throw Object.assign(new Error('Attendance is only available for approved events'), { statusCode: 400 });
  const { leveledUp } = await attendanceRepository.recordAttendance(registration.userId, registration.eventId, attended);

  try {
    if (attended) {
      if (leveledUp) {
        await checkAndGrant(registration.userId, 'level_5');
        await checkAndGrant(registration.userId, 'level_10');
      }
      await checkAndGrant(registration.userId, 'attend_3_events');
    }
  } catch {
    console.error('Could not update attendance achievements');
  }

  return historyRepository.findByUserAndEvent(registration.userId, registration.eventId);
};

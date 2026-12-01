import * as eventsRepository from './events.repository.js';
import { logActivity } from '../activityLogs/activityLogs.service.js';

const ADMIN_ROLES = ['superadmin', 'coordinator'];

const canManageAnyEvent = (user) => {
  if (ADMIN_ROLES.includes(user.role)) return true;
  return Boolean(user.adminRoles?.some((role) => {
    const perms = role.permissions?.events;
    return perms && ['manage', 'update', 'delete', 'create'].some((action) => perms.includes(action));
  }));
};

export const getAllEvents = async (query, user) => {
  return eventsRepository.findAll(query, user);
};

export const getUpcomingEvents = async (query) => {
  return eventsRepository.findUpcoming(query);
};

export const getMyEvents = async (organizerId, query) => {
  return eventsRepository.findByOrganizer(organizerId, query);
};

export const getEventById = async (id) => {
  const event = await eventsRepository.findById(id);
  if (!event) {
    const err = new Error('Event not found');
    err.statusCode = 404;
    throw err;
  }
  return event;
};

export const createEvent = async (data) => {
  const eventId = await eventsRepository.create({ ...data, status: 'pending' });
  const event = await eventsRepository.findById(eventId);
  logActivity(data.organizerId, 'create_event', JSON.stringify({ eventId, eventTitle: event?.title || 'Untitled' }));
  return event;
};

export const saveDraft = async (data) => {
  const sanitized = {
    title: data.title || 'Untitled Draft',
    description: data.description || ' ',
    date: data.date ? new Date(data.date) : new Date(Date.now() + 86400000),
    location: data.location || ' ',
    category: data.category || 'other',
    maxParticipants: data.maxParticipants || 100,
    image: data.image || null,
    organizerId: data.organizerId,
    status: 'draft',
  };
  const eventId = await eventsRepository.create(sanitized);
  return eventsRepository.findById(eventId);
};

export const updateEvent = async (id, data, user) => {
  const event = await eventsRepository.findById(id);
  if (!event) {
    const err = new Error('Event not found');
    err.statusCode = 404;
    throw err;
  }
  if (!canManageAnyEvent(user) && Number(event.organizerId) !== Number(user.id)) {
    const err = new Error('Not authorized to update this event');
    err.statusCode = 403;
    throw err;
  }

  const allowedFields = ['title', 'description', 'date', 'location', 'category', 'maxParticipants', 'image'];
  const updates = {};
  for (const key of allowedFields) {
    if (data[key] !== undefined) updates[key] = data[key];
  }

  const isAdmin = canManageAnyEvent(user);
  if (!isAdmin && Object.keys(updates).length > 0) {
    updates.status = 'pending';
    updates.rejectionReason = null;
    updates.verifiedBy = null;
    updates.verifiedAt = null;
  }

  await eventsRepository.update(id, updates);
  return eventsRepository.findById(id);
};

export const deleteEvent = async (id, user) => {
  const event = await eventsRepository.findById(id);
  if (!event) {
    const err = new Error('Event not found');
    err.statusCode = 404;
    throw err;
  }
  if (!canManageAnyEvent(user) && Number(event.organizerId) !== Number(user.id)) {
    const err = new Error('Not authorized to delete this event');
    err.statusCode = 403;
    throw err;
  }
  await eventsRepository.remove(id);
};

export const publishEvent = async (id, user) => {
  const event = await getEventById(id);
  if (Number(event.organizerId) !== Number(user.id)) {
    throw Object.assign(new Error('Not authorized to publish this event'), { statusCode: 403 });
  }
  if (event.status !== 'draft') {
    throw Object.assign(new Error('Only drafts can be published'), { statusCode: 409 });
  }
  if (event.title?.trim().length < 3 || event.title === 'Untitled Draft' ||
      !event.title || !event.description || event.description.trim().length < 10 ||
      !event.location?.trim() || !event.category ||
      !Number.isInteger(Number(event.maxParticipants)) || Number(event.maxParticipants) < 1 ||
      !Number.isFinite(new Date(event.date).getTime()) || new Date(event.date) <= new Date()) {
    throw Object.assign(new Error('Complete the draft details and choose a future date before publishing.'), { statusCode: 400 });
  }
  await eventsRepository.update(id, { status: 'pending', rejectionReason: null, verifiedBy: null, verifiedAt: null });
  return eventsRepository.findById(id);
};

// ---- Event Verification (admin only) ----

export const approveEvent = async (id, user) => {
  const event = await eventsRepository.findById(id);
  if (!event) {
    const err = new Error('Event not found');
    err.statusCode = 404;
    throw err;
  }
  await eventsRepository.update(id, {
    status: 'approved',
    rejectionReason: null,
    verifiedBy: user.id,
    verifiedAt: new Date(),
  });
  logActivity(event.organizerId, 'event_approved', JSON.stringify({ eventId: id, eventTitle: event.title }));
  return eventsRepository.findById(id);
};

export const rejectEvent = async (id, user, reason) => {
  const event = await eventsRepository.findById(id);
  if (!event) {
    const err = new Error('Event not found');
    err.statusCode = 404;
    throw err;
  }
  if (!reason || !reason.trim()) {
    const err = new Error('A rejection reason is required');
    err.statusCode = 400;
    throw err;
  }
  await eventsRepository.update(id, {
    status: 'rejected',
    rejectionReason: reason.trim(),
    verifiedBy: user.id,
    verifiedAt: new Date(),
  });
  logActivity(event.organizerId, 'event_rejected', JSON.stringify({ eventId: id, eventTitle: event.title, reason: reason.trim() }));
  return eventsRepository.findById(id);
};

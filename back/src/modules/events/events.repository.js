import crypto from 'crypto';
import pool from '../../config/database.js';

export const findAll = async ({ page = 1, limit = 20, category, status, search }, user) => {
  const offset = (page - 1) * limit;
  let where = '1=1';
  const params = [];

  if (category) {
    where += ' AND e.category = ?';
    params.push(category);
  }
  if (status) {
    where += ' AND e.status = ?';
    params.push(status);
  }
  if (search) {
    where += ' AND (e.title LIKE ? OR e.description LIKE ?)';
    const s = `%${search}%`;
    params.push(s, s);
  }
  const ADMIN_ROLES = ['superadmin', 'developer', 'coordinator'];
  const hasCustomEventAccess = user?.adminRoles?.some((role) => {
    const perms = role.permissions?.events;
    return perms && ['view', 'manage', 'update', 'delete', 'create', 'approve'].some((action) => perms.includes(action));
  });
  if (!user || (!ADMIN_ROLES.includes(user.role) && !hasCustomEventAccess)) {
    where += ' AND e.status = ? AND e.date >= NOW()';
    params.push('approved');
  }

  const [rows] = await pool.query(
    `SELECT e.id, e.title, e.description, e.date, e.location, e.category,
            e.maxParticipants, e.image, e.status, e.rejectionReason,
            e.organizerId, e.verifiedBy, e.verifiedAt, e.createdAt, e.updatedAt,
            (SELECT COUNT(*) FROM registrations WHERE eventId = e.id) as registeredCount,
            u.fullName as organizerName
     FROM events e JOIN users u ON e.organizerId = u.id
     WHERE ${where} ORDER BY e.date DESC LIMIT ? OFFSET ?`,
    [...params, Number(limit), Number(offset)]
  );

  const [countResult] = await pool.query(
    `SELECT COUNT(*) as total FROM events e WHERE ${where}`, params
  );

  return { events: rows, total: countResult[0].total };
};

export const findUpcoming = async ({ page = 1, limit = 20 } = {}) => {
  const offset = (page - 1) * limit;
  const [rows] = await pool.query(
    `SELECT e.id, e.title, e.description, e.date, e.location, e.category,
            e.maxParticipants, e.image, e.status, e.rejectionReason,
            e.organizerId, e.verifiedBy, e.verifiedAt, e.createdAt, e.updatedAt,
            (SELECT COUNT(*) FROM registrations WHERE eventId = e.id) as registeredCount,
            u.fullName as organizerName
     FROM events e JOIN users u ON e.organizerId = u.id
     WHERE e.date >= NOW() AND e.status = 'approved'
     ORDER BY e.date ASC LIMIT ? OFFSET ?`,
    [Number(limit), Number(offset)]
  );
  return rows;
};

export const findByOrganizer = async (organizerId, { page = 1, limit = 20 } = {}) => {
  const offset = (page - 1) * limit;
  const [rows] = await pool.query(
    `SELECT e.id, e.title, e.description, e.date, e.location, e.category,
            e.maxParticipants, e.image, e.status, e.rejectionReason,
            e.organizerId, e.verifiedBy, e.verifiedAt, e.createdAt, e.updatedAt,
            e.checkin_code, (SELECT COUNT(*) FROM registrations WHERE eventId = e.id) as registeredCount,
            u.fullName as organizerName,
            (SELECT COUNT(*) FROM registrations WHERE eventId = e.id AND status = 'Attended') as attendedCount
     FROM events e JOIN users u ON e.organizerId = u.id
     WHERE e.organizerId = ? ORDER BY e.createdAt DESC LIMIT ? OFFSET ?`,
    [organizerId, Number(limit), Number(offset)]
  );
  return rows;
};

export const findById = async (id) => {
  const [rows] = await pool.query(
    `SELECT e.id, e.title, e.description, e.date, e.location, e.category,
            e.maxParticipants, e.image, e.status, e.rejectionReason,
            e.organizerId, e.verifiedBy, e.verifiedAt, e.createdAt, e.updatedAt,
            (SELECT COUNT(*) FROM registrations WHERE eventId = e.id) as registeredCount,
            u.fullName as organizerName
     FROM events e JOIN users u ON e.organizerId = u.id WHERE e.id = ?`,
    [id]
  );
  return rows[0] || null;
};

const generateCheckinCode = async () => {
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
    const [existing] = await pool.query('SELECT id FROM events WHERE checkin_code = ?', [code]);
    if (existing.length === 0) return code;
  }
  throw new Error('Could not generate unique check-in code');
};

export const create = async (data) => {
  const checkinCode = await generateCheckinCode();
  const [result] = await pool.query(
    `INSERT INTO events (title, description, date, location, category, maxParticipants, image, organizerId, status, checkin_code)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [data.title, data.description, data.date, data.location, data.category, data.maxParticipants, data.image || null, data.organizerId, data.status || 'pending', checkinCode]
  );
  return result.insertId;
};

export const update = async (id, data) => {
  const keys = Object.keys(data);
  const values = Object.values(data);
  const setClause = keys.map((key) => `${key} = ?`).join(', ');
  await pool.query(`UPDATE events SET ${setClause} WHERE id = ?`, [...values, id]);
};

export const remove = async (id) => {
  await pool.query('DELETE FROM events WHERE id = ?', [id]);
};

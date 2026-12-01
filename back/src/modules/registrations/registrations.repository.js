import pool from '../../config/database.js';

export const createWithCapacityLock = async (userId, eventId) => {
  if (!Number.isSafeInteger(Number(eventId)) || Number(eventId) <= 0) {
    throw Object.assign(new Error('Invalid event ID'), { statusCode: 400 });
  }
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    // All registration writers lock the event first, serializing capacity checks.
    const [[event]] = await connection.query('SELECT id, title, date, status, maxParticipants, organizerId FROM events WHERE id = ? FOR UPDATE', [eventId]);
    if (!event) throw Object.assign(new Error('Event not found'), { statusCode: 404 });
    if (event.status !== 'approved' || !(new Date(event.date).getTime() > Date.now())) {
      throw Object.assign(new Error('Event is not open for registration'), { statusCode: 400 });
    }
    if (Number(event.organizerId) === Number(userId)) throw Object.assign(new Error('You cannot register for your own event'), { statusCode: 403 });
    const [existing] = await connection.query('SELECT id FROM registrations WHERE userId = ? AND eventId = ? FOR UPDATE', [userId, eventId]);
    if (existing.length) throw Object.assign(new Error('Already registered for this event'), { statusCode: 409 });
    const [[{ count }]] = await connection.query('SELECT COUNT(*) as count FROM registrations WHERE eventId = ?', [eventId]);
    if (Number(count) >= Number(event.maxParticipants)) throw Object.assign(new Error('Event is full'), { statusCode: 409 });
    const [result] = await connection.query('INSERT INTO registrations (userId, eventId) VALUES (?, ?)', [userId, eventId]);
    await connection.commit();
    return { registrationId: result.insertId, event };
  } catch (err) {
    await connection.rollback();
    if (err.code === 'ER_DUP_ENTRY') throw Object.assign(new Error('Already registered for this event'), { statusCode: 409 });
    throw err;
  } finally {
    connection.release();
  }
};

export const findByUserAndEvent = async (userId, eventId) => {
  const [rows] = await pool.query(
    'SELECT * FROM registrations WHERE userId = ? AND eventId = ?',
    [userId, eventId]
  );
  return rows[0] || null;
};

export const countByEvent = async (eventId) => {
  const [rows] = await pool.query(
    'SELECT COUNT(*) as count FROM registrations WHERE eventId = ?',
    [eventId]
  );
  return rows[0].count;
};

export const findById = async (id) => {
  const [rows] = await pool.query(
    `SELECT r.*, e.title as eventTitle, u.fullName as userName
     FROM registrations r JOIN events e ON r.eventId = e.id JOIN users u ON r.userId = u.id
     WHERE r.id = ?`,
    [id]
  );
  return rows[0] || null;
};

export const create = async (userId, eventId) => {
  const [result] = await pool.query(
    'INSERT INTO registrations (userId, eventId) VALUES (?, ?)',
    [userId, eventId]
  );
  return result.insertId;
};
export const findByUser = async (userId) => {
  const [rows] = await pool.query(
    `SELECT r.*, e.title as eventTitle, e.date, e.location, e.category
     FROM registrations r JOIN events e ON r.eventId = e.id
     WHERE r.userId = ? ORDER BY r.createdAt DESC`,
    [userId]
  );
  return rows;
};

export const findByEvent = async (eventId) => {
  const [rows] = await pool.query(
    `SELECT r.id, r.userId, r.eventId, r.status, r.attended_at, r.createdAt,
            u.fullName, u.username, u.avatar, u.level
     FROM registrations r JOIN users u ON r.userId = u.id
     WHERE r.eventId = ? ORDER BY r.createdAt ASC`,
    [eventId]
  );
  return rows;
};

export const findAttendeeProfile = async (eventId, userId) => {
  const [[profile]] = await pool.query(
    `SELECT u.id, u.fullName, u.username, u.avatar, u.bio, u.level, u.xp
     FROM registrations r JOIN users u ON u.id = r.userId
     WHERE r.eventId = ? AND r.userId = ?`, [eventId, userId]);
  return profile || null;
};

export const findCheckinCode = async (eventId) => {
  const [[event]] = await pool.query('SELECT checkin_code FROM events WHERE id = ?', [eventId]);
  return event?.checkin_code;
};

export const findRecipientEmails = async (eventId) => {
  const [rows] = await pool.query(
    `SELECT u.email FROM registrations r JOIN users u ON u.id = r.userId
     WHERE r.eventId = ? AND r.status = 'Registered' AND u.status = 'active'`, [eventId]);
  return [...new Set(rows.map(row => row.email).filter(Boolean))];
};

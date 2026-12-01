import pool from '../../config/database.js';

export const recordAttendance = async (userId, eventId, attended) => {
  if (typeof attended !== 'boolean') throw Object.assign(new Error('attended must be true or false'), { statusCode: 400 });
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [registrations] = await connection.query('SELECT * FROM registrations WHERE userId = ? AND eventId = ? FOR UPDATE', [userId, eventId]);
    const registration = registrations[0];
    if (!registration) throw Object.assign(new Error('You are not registered for this event.'), { statusCode: 404 });
    const [history] = await connection.query('SELECT * FROM past_event_history WHERE userId = ? AND eventId = ? FOR UPDATE', [userId, eventId]);
    if (registration.status === 'Attended' || history[0]?.attended) {
      throw Object.assign(new Error('Attendance already recorded for this registration.'), { statusCode: 409 });
    }
    const xpEarned = attended ? 50 : 0;
    await connection.query('UPDATE registrations SET status = ?, attended_at = ? WHERE id = ?', [attended ? 'Attended' : 'Missing', attended ? new Date() : null, registration.id]);
    await connection.query(
      `INSERT INTO past_event_history (userId, eventId, registrationId, attended, xpEarned, status)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE attended = VALUES(attended), xpEarned = VALUES(xpEarned), status = VALUES(status)`,
      [userId, eventId, registration.id, attended, xpEarned, attended ? 'attended' : 'missed']
    );
    await connection.query('DELETE FROM upcoming_events WHERE userId = ? AND eventId = ?', [userId, eventId]);
    let leveledUp = false;
    if (attended) {
      const [users] = await connection.query('SELECT xp, level FROM users WHERE id = ? FOR UPDATE', [userId]);
      if (!users[0]) throw Object.assign(new Error('User not found'), { statusCode: 404 });
      let xp = Number(users[0].xp) + xpEarned;
      let level = Math.max(1, Number(users[0].level));
      while (xp >= level * 100) { xp -= level * 100; level++; leveledUp = true; }
      await connection.query('UPDATE users SET xp = ?, level = ? WHERE id = ?', [xp, level, userId]);
    }
    await connection.commit();
    return { xpEarned, leveledUp };
  } catch (err) {
    await connection.rollback();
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

export const updateStatus = async (userId, eventId) => {
  const [result] = await pool.query(
    `UPDATE registrations SET status = 'Attended', attended_at = NOW() WHERE userId = ? AND eventId = ?`,
    [userId, eventId]
  );
  return result.affectedRows;
};

export const findEventById = async (eventId) => {
  const [rows] = await pool.query('SELECT * FROM events WHERE id = ?', [eventId]);
  return rows[0] || null;
};

export const findPastHistory = async (userId, eventId) => {
  const [rows] = await pool.query(
    'SELECT * FROM past_event_history WHERE userId = ? AND eventId = ?',
    [userId, eventId]
  );
  return rows[0] || null;
};

export const createPastHistory = async (data) => {
  const [result] = await pool.query(
    `INSERT INTO past_event_history (userId, eventId, registrationId, attended, xpEarned, status)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [data.userId, data.eventId, data.registrationId, data.attended, data.xpEarned, data.status]
  );
  return result.insertId;
};

export const updatePastHistory = async (userId, eventId, data) => {
  await pool.query(
    `UPDATE past_event_history SET attended = ?, xpEarned = ?, status = ? WHERE userId = ? AND eventId = ?`,
    [data.attended, data.xpEarned, data.status, userId, eventId]
  );
};

export const removeUpcoming = async (userId, eventId) => {
  await pool.query(
    'DELETE FROM upcoming_events WHERE userId = ? AND eventId = ?',
    [userId, eventId]
  );
};

export const findByCheckinCode = async (code) => {
  const [rows] = await pool.query(
    'SELECT * FROM events WHERE checkin_code = ?',
    [code]
  );
  return rows[0] || null;
};

export const getRegistrationsWithStatus = async (userId) => {
  const [rows] = await pool.query(
    `SELECT r.id, r.userId, r.eventId, r.status, r.attended_at, r.createdAt as registeredAt,
            e.title, e.description, e.date, e.location, e.category, e.image, e.status as eventStatus
     FROM registrations r
     JOIN events e ON r.eventId = e.id
     WHERE r.userId = ?
     ORDER BY e.date DESC`,
    [userId]
  );
  return rows;
};

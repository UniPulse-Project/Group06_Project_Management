import pool from '../../config/database.js';
import logger from '../../config/logger.js';

const READ_ONLY_KEYWORDS = ['select', 'show', 'describe', 'desc', 'explain'];
const BLOCKED_FUNCTIONS = /\b(INTO\s+(OUTFILE|DUMPFILE)|LOAD_FILE|SLEEP|BENCHMARK|GET_LOCK|RELEASE_LOCK)\b/i;

export const validateReadOnlyQuery = (queryText) => {
  const trimmed = String(queryText || '').trim();
  if (!trimmed) {
    const err = new Error('Query is required.');
    err.statusCode = 400;
    throw err;
  }

  const withoutTrailingSemicolon = trimmed.replace(/;+\s*$/, '');
  if (withoutTrailingSemicolon.includes(';')) {
    const err = new Error('Only one read-only statement can be executed at a time.');
    err.statusCode = 403;
    throw err;
  }
  if (/--|\/\*|#/.test(withoutTrailingSemicolon)) {
    const err = new Error('SQL comments are not allowed in the query console.');
    err.statusCode = 403;
    throw err;
  }

  const firstWord = withoutTrailingSemicolon.split(/\s+/)[0].toLowerCase();
  if (!READ_ONLY_KEYWORDS.includes(firstWord)) {
    const err = new Error('The query console only allows read-only SELECT, SHOW, DESCRIBE and EXPLAIN statements.');
    err.statusCode = 403;
    throw err;
  }
  if (BLOCKED_FUNCTIONS.test(withoutTrailingSemicolon)) {
    const err = new Error('This query uses a function that is blocked for safety.');
    err.statusCode = 403;
    throw err;
  }

  return withoutTrailingSemicolon;
};

export const execute = async (queryText, adminId) => {
  const safeQuery = validateReadOnlyQuery(queryText);

  let rows, fields, affected, status, errorMsg;
  try {
    const [result, fieldsMeta] = await pool.query(safeQuery);
    // SELECT / SHOW returns an array of row objects
    if (Array.isArray(result)) {
      rows = result;
      fields = fieldsMeta ? fieldsMeta.map((f) => f.name) : [];
      affected = result.length;
    } else {
      // INSERT / UPDATE / DELETE / CREATE / ALTER
      rows = [];
      fields = [];
      affected = result.affectedRows ?? result.changedRows ?? 0;
    }
    status = 'success';
  } catch (err) {
    status = 'error';
    errorMsg = err.message;
    // Log the failed query
    await logQuery(adminId, safeQuery, null, 'error', errorMsg).catch(() => {});
    const wrapped = new Error(err.message);
    wrapped.statusCode = 400;
    throw wrapped;
  }

  // Log the successful query
  await logQuery(adminId, safeQuery, affected, 'success', null).catch(() => {});

  return { rows, fields, affected, status };
};

async function logQuery(adminId, queryText, affected, status, errorMsg) {
  try {
    await pool.query(
      `INSERT INTO query_logs (adminId, query_text, affected, status, errorMsg) VALUES (?, ?, ?, ?, ?)`,
      [adminId, queryText, affected, status, errorMsg]
    );
  } catch (e) {
    // Table may not exist yet (pre-migration) — just warn
    logger.warn('Could not log query:', e.message);
  }
}

export const getLogs = async ({ page = 1, limit = 50 } = {}) => {
  const offset = (Number(page) - 1) * Number(limit);
  try {
    const [rows] = await pool.query(
      `SELECT ql.*, u.username, u.fullName
       FROM query_logs ql
       JOIN users u ON ql.adminId = u.id
       ORDER BY ql.executedAt DESC
       LIMIT ? OFFSET ?`,
      [Number(limit), offset]
    );
    return rows;
  } catch {
    return [];
  }
};

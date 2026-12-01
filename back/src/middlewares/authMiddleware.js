import { verifyToken } from '../utils/jwt.js';
import { error } from '../utils/response.js';
import pool from '../config/database.js';

export const authenticate = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return error(res, 'Access denied. No token provided.', 401);
  }

  let decoded;
  try {
    decoded = verifyToken(authHeader.split(' ')[1]);
  } catch {
    return error(res, 'Invalid or expired token.', 401);
  }

  try {
    const [accounts] = await pool.query('SELECT id, role, status, isVerified, otp FROM users WHERE id = ?', [decoded.id]);
    const account = accounts[0];
    if (!account || account.status === 'suspended' || (Number(account.isVerified) === 0 && account.otp)) {
      return error(res, 'Your session is no longer valid. Please sign in again.', 401);
    }
    req.user = { ...decoded, role: account.role };
  } catch {
    return error(res, 'Authentication service is temporarily unavailable.', 503);
  }

  try {
    const [rows] = await pool.query(
      `SELECT ar.id, ar.name, ar.permissions
       FROM admin_roles ar
       JOIN user_admin_roles uar ON ar.id = uar.roleId
       WHERE uar.userId = ?`,
      [req.user.id]
    );
    req.user.adminRoles = rows.map((r) => ({
      id: r.id,
      name: r.name,
      permissions: typeof r.permissions === 'string' ? JSON.parse(r.permissions) : r.permissions,
    }));
  } catch {
    return error(res, 'Authentication service is temporarily unavailable.', 503);
  }

  return next();
};

export const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      const decoded = verifyToken(token);
      const [accounts] = await pool.query('SELECT id, role, status, isVerified, otp FROM users WHERE id = ?', [decoded.id]);
      const account = accounts[0];
      if (!account || account.status === 'suspended' || (Number(account.isVerified) === 0 && account.otp)) return next();
      req.user = { ...decoded, role: account.role };

      try {
        const [rows] = await pool.query(
          `SELECT ar.id, ar.name, ar.permissions
           FROM admin_roles ar
           JOIN user_admin_roles uar ON ar.id = uar.roleId
           WHERE uar.userId = ?`,
          [req.user.id]
        );
        req.user.adminRoles = rows.map((r) => ({
          id: r.id,
          name: r.name,
          permissions: typeof r.permissions === 'string' ? JSON.parse(r.permissions) : r.permissions,
        }));
      } catch {
        req.user.adminRoles = [];
      }
    }
  } catch {
    // ignore invalid token for optional auth
  }
  next();
};

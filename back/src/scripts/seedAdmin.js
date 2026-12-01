// One-time script to create the first System Admin account.
// Admins are never created through public signup — only the System Admin
// (seeded here) or an existing admin via the Users Management screen can
// create more admin/organizer accounts.
//
// Usage:
//   cd back
//   node src/scripts/seedAdmin.js
//
// Reads ADMIN_EMAIL / ADMIN_PASSWORD / ADMIN_USERNAME / ADMIN_FULLNAME from
// the environment. If ADMIN_PASSWORD is omitted, a strong password is generated
// and printed once.

import crypto from 'crypto';
import pool from '../config/database.js';
import { hashPassword } from '../utils/password.js';
import logger from '../config/logger.js';

const username = process.env.ADMIN_USERNAME || 'admin';
const email = process.env.ADMIN_EMAIL || 'admin@unipulse.edu';
const fullName = process.env.ADMIN_FULLNAME || 'System Admin';
const configuredPassword = process.env.ADMIN_PASSWORD;
const generatedPassword = !configuredPassword
  ? crypto.randomBytes(18).toString('base64url')
  : null;
const password = configuredPassword || generatedPassword;

const run = async () => {
  try {
    const [existing] = await pool.query(
      "SELECT id FROM users WHERE role IN ('superadmin', 'admin') LIMIT 1"
    );

    if (existing.length > 0) {
      logger.info('A System Admin account already exists. Skipping seed.');
      process.exit(0);
    }

    const [taken] = await pool.query(
      'SELECT id FROM users WHERE email = ? OR username = ?',
      [email, username]
    );
    if (taken.length > 0) {
      logger.error(`Email ${email} or username ${username} is already in use. Aborting.`);
      process.exit(1);
    }

    const hashed = await hashPassword(password);
    await pool.query(
      `INSERT INTO users (username, email, password, fullName, role, status, isVerified)
       VALUES (?, ?, ?, ?, 'superadmin', 'active', TRUE)`,
      [username, email, hashed, fullName]
    );

    logger.info('System Admin account created successfully.');
    logger.info(`  Email:    ${email}`);
    if (generatedPassword) {
      logger.info(`  Password: ${generatedPassword}`);
      logger.info('This generated password is shown only once. Store it now.');
    } else {
      logger.info('  Password: (configured via ADMIN_PASSWORD)');
    }
    logger.info('Please log in and change this password immediately.');
    process.exit(0);
  } catch (err) {
    logger.error('Failed to seed admin account:', err.message);
    process.exit(1);
  }
};

run();

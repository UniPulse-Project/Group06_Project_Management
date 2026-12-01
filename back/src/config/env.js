import dotenv from 'dotenv';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config({ path: join(__dirname, '../../.env') });

const nodeEnv = process.env.NODE_ENV || 'development';

const readSecret = (name) => {
  const value = process.env[name];
  if (value && value.trim()) return value.trim();
  if (nodeEnv === 'production') {
    throw new Error(`${name} must be configured in production.`);
  }
  console.warn(`[config] ${name} is not set; using an ephemeral development value.`);
  return crypto.randomBytes(48).toString('hex');
};

const env = {
  port: parseInt(process.env.PORT, 10) || 4000,
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT, 10) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    name: process.env.DB_NAME || 'unipulse',
    ssl: process.env.DB_SSL !== 'false',
    sslRejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false',
  },
  jwt: {
    secret: readSecret('JWT_SECRET'),
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
  },
  emailUser: process.env.EMAIL_USER || '',
  emailPass: process.env.EMAIL_PASS || '',
  bcryptRounds: parseInt(process.env.BCRYPT_ROUNDS, 10) || 10,
  nodeEnv,
  // Comma-separated browser origins. CLIENT_URL is the name used by render.yaml; "*" allows all.
  corsOrigins: (process.env.CORS_ORIGINS || process.env.CLIENT_URL || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  checkin: {
    opensHoursBefore: parseInt(process.env.CHECKIN_OPENS_HOURS_BEFORE, 10) || 168,
    closesHoursAfter: parseInt(process.env.CHECKIN_CLOSES_HOURS_AFTER, 10) || 48,
  },
};

export default env;

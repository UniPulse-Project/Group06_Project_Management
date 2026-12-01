import mysql from 'mysql2/promise';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import env from './env.js';
import logger from './logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ssl = env.db.ssl
  ? { rejectUnauthorized: env.db.sslRejectUnauthorized }
  : undefined;

if (ssl) {
  const caCandidates = [
    process.env.DB_SSL_CA,
    path.join(__dirname, '../../ca.pem'),
    path.resolve(process.cwd(), 'ca.pem'),
  ].filter(Boolean);
  const caPath = caCandidates.find((candidate) => fs.existsSync(candidate));
  if (caPath) {
    ssl.ca = fs.readFileSync(caPath);
  } else if (ssl.rejectUnauthorized) {
    logger.warn('DB SSL is enabled but no CA bundle was found; relying on system certificate authorities.');
  }
}

const pool = mysql.createPool({
  host: env.db.host,
  port: env.db.port,
  user: env.db.user,
  password: env.db.password,
  database: env.db.name,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,

  connectTimeout: 10000,
  enableKeepAlive: true,
  keepAliveInitialDelay: 10000,

  ssl,
});

pool.getConnection()
  .then((connection) => {
    connection.release();
    logger.info('Connected to MySQL database');
  })
  .catch((err) => logger.error('Database connection failed:', err.message));

export default pool;

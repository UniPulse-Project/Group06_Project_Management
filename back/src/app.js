import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import cors from 'cors';
import env from './config/env.js';
import { notFound, errorHandler } from './middlewares/errorMiddleware.js';
import slowQueryLogger from './middlewares/slowQueryLogger.js';
import { authRateLimit, otpVerifyRateLimit } from './middlewares/rateLimitMiddleware.js';

import authRoutes from './modules/auth/auth.routes.js';
import otpRoutes from './modules/auth/otp.routes.js';
import usersRoutes from './modules/users/users.routes.js';
import eventsRoutes from './modules/events/events.routes.js';
import registrationsRoutes from './modules/registrations/registrations.routes.js';
import friendsRoutes from './modules/friends/friends.routes.js';
import achievementsRoutes from './modules/achievements/achievements.routes.js';
import activityLogsRoutes from './modules/activityLogs/activityLogs.routes.js';
import reportsRoutes from './modules/reports/reports.routes.js';
import adminRoutes from './modules/admin/admin.routes.js';
import backupRoutes from './modules/backup/backup.routes.js';
import historyRoutes from './modules/history/history.routes.js';
import uploadRoutes from './modules/upload/upload.routes.js';
import savedEventsRoutes from './modules/savedEvents/savedEvents.routes.js';
import queryConsoleRoutes from './modules/queryConsole/queryConsole.routes.js';
import attendanceRoutes from './modules/attendance/attendance.routes.js';
import adminRolesRoutes from './modules/admin-roles/admin-roles.routes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const uploadsDir = path.join(__dirname, '../uploads');
fs.mkdirSync(uploadsDir, { recursive: true });

app.disable('x-powered-by');

app.use(cors({
  origin(origin, callback) {
    if (!origin) return callback(null, true);
    if (env.corsOrigins.includes('*') || env.corsOrigins.includes(origin)) return callback(null, true);
    const isLocalDev = env.nodeEnv !== 'production'
      && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
    return callback(null, isLocalDev);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(self), geolocation=(self), microphone=()');
  next();
});

app.use(slowQueryLogger);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

app.use('/uploads', express.static(uploadsDir, {
  fallthrough: false,
  setHeaders(res) {
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self' data:; sandbox");
  },
}));

app.get('/api/health', (req, res) => {
  res.json({ success: true, message: 'UniPulse API is running' });
});

app.use('/api/auth/login', authRateLimit);
app.use('/api/auth/register', authRateLimit);
app.use('/api/auth/otp/register', authRateLimit);
app.use('/api/auth/otp/resend', authRateLimit);
app.use('/api/auth/otp/forgot-password', authRateLimit);
app.use('/api/auth/otp/verify', otpVerifyRateLimit);
app.use('/api/auth/otp/reset-password', otpVerifyRateLimit);

app.use('/api/auth', authRoutes);
app.use('/api/auth/otp', otpRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/events', eventsRoutes);
app.use('/api/registrations', registrationsRoutes);
app.use('/api/friends', friendsRoutes);
app.use('/api/achievements', achievementsRoutes);
app.use('/api/activity-logs', activityLogsRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/backup', backupRoutes);
app.use('/api/history', historyRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/saved-events', savedEventsRoutes);
app.use('/api/query-console', queryConsoleRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/admin-roles', adminRolesRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;

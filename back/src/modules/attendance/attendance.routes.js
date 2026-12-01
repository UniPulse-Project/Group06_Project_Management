import { Router } from 'express';
import * as attendanceController from './attendance.controller.js';
import { authenticate } from '../../middlewares/authMiddleware.js';
import { checkinRateLimit } from '../../middlewares/rateLimitMiddleware.js';

const router = Router();

router.post('/checkin', authenticate, checkinRateLimit, attendanceController.checkIn);
router.post('/checkin-by-code', authenticate, checkinRateLimit, attendanceController.checkInByCode);
router.get('/my-history', authenticate, attendanceController.getUserHistory);

export default router;

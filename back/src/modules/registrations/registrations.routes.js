import { Router } from 'express';
import * as registrationsController from './registrations.controller.js';
import { authenticate } from '../../middlewares/authMiddleware.js';
import { rateLimit } from '../../middlewares/rateLimitMiddleware.js';

const router = Router();

router.post('/', authenticate, registrationsController.registerForEvent);
router.get('/my', authenticate, registrationsController.getMyRegistrations);
router.get('/check/:eventId', authenticate, registrationsController.checkRegistration);
router.get('/event/:eventId', authenticate, registrationsController.getEventRegistrations);

const emailLimit = rateLimit({ windowMs: 60000, max: 1, keyGenerator: req => `${req.user.id}:${req.params.eventId}` });
router.get('/event/:eventId/attendees/:userId', authenticate, registrationsController.getAttendeeProfile);
router.get('/event/:eventId/checkin-code', authenticate, registrationsController.getCheckinSharing);
router.post('/event/:eventId/email-code', authenticate, emailLimit, registrationsController.emailCheckinCode);

export default router;

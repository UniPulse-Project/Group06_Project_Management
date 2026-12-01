import nodemailer from 'nodemailer';
import env from '../../config/env.js';

const transporter = nodemailer.createTransport({ service: 'gmail', auth: { user: env.emailUser, pass: env.emailPass }, connectionTimeout: 15000, greetingTimeout: 15000, socketTimeout: 20000 });
export const sendCheckinEmails = async (emails, event, code, window) => {
  if (!env.emailUser || !env.emailPass) throw Object.assign(new Error('Email delivery is not configured'), { statusCode: 503 });
  let sent = 0;
  let next = 0;
  const worker = async () => { while (next < emails.length) {
    const to = emails[next++];
    try {
      await transporter.sendMail({
        from: env.emailUser, to, subject: `Check in: ${event.title}`,
        text: `Your six-digit check-in code for ${event.title} is ${code}.\n\nSign in to UniPulse and open Check in to enter this code. You must be registered for this event.\nCheck-in opens: ${new Date(window.opensAt).toISOString()} (UTC)\nCheck-in closes: ${new Date(window.closesAt).toISOString()} (UTC)\nEach student may check in once.`,
      });
      sent++;
    } catch { /* Return delivery counts without exposing recipient addresses. */ }
  } };
  await Promise.all(Array.from({ length: Math.min(4, emails.length) }, worker));
  return { sent, failed: emails.length - sent };
};

import { error } from '../utils/response.js';

const buckets = new Map();
const cleanup = setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}, 60_000);
if (typeof cleanup.unref === 'function') cleanup.unref();

const defaultKey = (req) => req.ip;

export const rateLimit = ({ windowMs = 15 * 60 * 1000, max = 20, keyGenerator = defaultKey, message } = {}) => {
  return (req, res, next) => {
    const key = `${req.method}:${req.baseUrl}${req.path}:${keyGenerator(req)}`;
    const now = Date.now();
    let bucket = buckets.get(key);

    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(key, bucket);
    }

    bucket.count += 1;
    const remaining = Math.max(0, max - bucket.count);
    res.setHeader('RateLimit-Limit', String(max));
    res.setHeader('RateLimit-Remaining', String(remaining));
    res.setHeader('RateLimit-Reset', String(Math.ceil(bucket.resetAt / 1000)));

    if (bucket.count > max) {
      res.setHeader('Retry-After', String(Math.ceil((bucket.resetAt - now) / 1000)));
      return error(res, message || 'Too many requests. Please try again later.', 429);
    }

    return next();
  };
};

export const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: 'Too many authentication attempts. Please try again later.',
});

export const otpVerifyRateLimit = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 10,
  keyGenerator: (req) => `${req.ip}:${req.body?.email || ''}`,
  message: 'Too many verification attempts. Please request a new code later.',
});

export const checkinRateLimit = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 15,
  keyGenerator: (req) => String(req.user.id),
  message: 'Too many check-in attempts. Please try again later.',
});

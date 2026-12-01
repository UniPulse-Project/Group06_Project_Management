import logger from '../config/logger.js';

export const notFound = (req, res, next) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
};

export const errorHandler = (err, req, res, next) => {
  logger.error(err.stack);
  const isUploadError = err.name === 'MulterError';
  const statusCode = isUploadError ? 400 : Number(err.statusCode) || 500;
  const message = isUploadError
    ? (err.code === 'LIMIT_FILE_SIZE' ? 'Image must be 5 MB or smaller.' : 'Upload failed.')
    : statusCode >= 500
      ? 'Internal server error'
      : (err.message || 'Request failed');
  if (res.headersSent) return next(err);
  res.status(statusCode).json({ success: false, message });
};

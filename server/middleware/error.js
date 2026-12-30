import mongoose from 'mongoose';
import { ApiError } from '../utils/http.js';

export function notFound(_req, _res, next) {
  next(new ApiError(404, 'Resource not found.'));
}

function normalize(error) {
  if (error instanceof ApiError) return error;
  if (error.code === 11000) {
    const field = Object.keys(error.keyPattern || {})[0] || 'value';
    return new ApiError(409, `That ${field} is already taken.`, { [field]: `That ${field} is already taken.` });
  }
  if (error.name === 'MulterError') {
    return new ApiError(400, error.code === 'LIMIT_FILE_SIZE' ? 'Image must be smaller than 1 MB.' : 'Invalid upload.');
  }
  if (error instanceof mongoose.Error.ValidationError || error instanceof mongoose.Error.CastError) {
    return new ApiError(400, 'Invalid data.');
  }
  if (error.type === 'entity.parse.failed') return new ApiError(400, 'Malformed JSON.');
  if (error.type === 'entity.too.large') return new ApiError(413, 'Request is too large.');
  if (/Mongo(ose)?(Network|ServerSelection)Error/.test(error.name)) {
    return new ApiError(503, 'The database is temporarily unavailable.');
  }
  return null;
}

/** Central handler: internal details are logged, never sent to the client. */
export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  const known = normalize(error);
  if (!known || known.status >= 500) console.error(`${req.method} ${req.originalUrl}`, error);
  res.status(known?.status || 500).json({
    success: false,
    message: known?.message || 'Something went wrong. Please try again.',
    ...(known?.errors && { errors: known.errors }),
  });
}

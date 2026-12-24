import { ZodError } from 'zod';
import { ApiError } from '../lib/errors.js';

function toApiError(error) {
  if (error instanceof ApiError) return error;
  if (error instanceof ZodError) {
    const fields = {};
    for (const issue of error.issues) fields[issue.path.join('.') || 'form'] ??= issue.message;
    return new ApiError(400, 'INVALID_INPUT', 'Please check the highlighted fields.', fields);
  }
  if (error.type === 'entity.parse.failed') return new ApiError(400, 'INVALID_JSON', 'The request was not valid JSON.');
  if (error.type === 'entity.too.large') return new ApiError(413, 'TOO_LARGE', 'The request is too large.');
  return null;
}

// Express recognises an error handler by its four arguments.
export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  let known = toApiError(error);
  if (!known) {
    // The error type and place only. Database messages can contain personal data.
    const where = error.stack?.split('\n').find((line) => line.includes('/src/'))?.trim();
    console.error('Unexpected error:', req.method, req.baseUrl + (req.route?.path ?? ''), error.name, error.code ?? '', where ?? '');
    known = new ApiError(500, 'SERVER_ERROR', 'Something went wrong. Please try again.');
  }
  res.status(known.status).json({
    error: { code: known.code, message: known.message, ...(known.fields && { fields: known.fields }) },
  });
}

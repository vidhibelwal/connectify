export class ApiError extends Error {
  constructor(status, message, errors) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

/** Every successful response has the shape { success, data, message?, meta? }. */
export function send(res, data = null, { status = 200, message, meta } = {}) {
  res.status(status).json({ success: true, data, ...(message && { message }), ...(meta && { meta }) });
}

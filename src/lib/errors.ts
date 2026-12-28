/** Error carrying an HTTP status; thrown by services and converted to JSON by the API layer. */
export class AppError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown,
    public code?: string,
  ) {
    super(message);
  }
}

export const badRequest = (msg: string, details?: unknown) => new AppError(400, msg, details, "BAD_REQUEST");
export const unauthorized = (msg = "Please sign in to continue.") => new AppError(401, msg, undefined, "UNAUTHORIZED");
export const forbidden = (msg = "You do not have permission to do this.") => new AppError(403, msg, undefined, "FORBIDDEN");
export const notFound = (msg = "Not found.") => new AppError(404, msg, undefined, "NOT_FOUND");
export const conflict = (msg: string) => new AppError(409, msg, undefined, "CONFLICT");
export const tooMany = (msg = "Too many attempts. Please wait and try again.") =>
  new AppError(429, msg, undefined, "RATE_LIMITED");

import { STATUS_CODES } from 'node:http';

/** Error with an HTTP status. Its message is always safe to show to clients. */
export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const badRequest = (m: string) => new AppError(400, m);
export const unauthorized = (m = 'Authentication required') => new AppError(401, m);
export const forbidden = (m = 'You do not have access to this resource') => new AppError(403, m);
export const notFound = (m = 'Resource not found') => new AppError(404, m);
export const conflict = (m: string) => new AppError(409, m);

export interface ErrorBody {
  statusCode: number;
  error: string;
  message: string;
}

export function errorBody(statusCode: number, message: string): ErrorBody {
  return { statusCode, error: STATUS_CODES[statusCode] ?? 'Error', message };
}

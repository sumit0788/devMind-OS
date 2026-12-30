import { Prisma } from '@prisma/client';
import { logger } from '../utils/logger.js';

export class ApiError extends Error {
  statusCode;
  errors;

  constructor(statusCode, message, errors = []) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
    Object.setPrototypeOf(this, ApiError.prototype);
  }
}

const DATABASE_UNAVAILABLE_CODES = new Set(['P1000', 'P1001', 'P1002', 'P1003', 'P1008', 'P1017', 'P2024']);

export const isDatabaseUnavailable = (err) =>
  err instanceof Prisma.PrismaClientInitializationError ||
  (err instanceof Prisma.PrismaClientKnownRequestError && DATABASE_UNAVAILABLE_CODES.has(err.code));

export const errorHandler = (
  err,
  _req,
  res,
  _next
) => {
  let statusCode = 500;
  let message = 'Internal Server Error';
  let errors = [];

  if (err instanceof ApiError) {
    statusCode = err.statusCode;
    message = err.message;
    errors = err.errors;
  } else if (isDatabaseUnavailable(err)) {
    statusCode = 503;
    message = 'The database is not reachable right now. Try again in a moment.';
    logger.error('Database unavailable:', err);
  } else if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      statusCode = 409;
      const targetField = (err.meta?.target)?.join(', ') || 'field';
      message = `Conflict: Duplicate value for unique field (${targetField})`;
    } else if (err.code === 'P2025') {
      statusCode = 404;
      message = 'Resource not found in database';
    } else {
      statusCode = 400;
      message = `Database Error: ${err.message}`;
    }
  } else {
    logger.error('Unhandled Server Error:', err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    errors,
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
  });
};

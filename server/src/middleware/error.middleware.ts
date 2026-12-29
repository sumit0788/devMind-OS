import { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { logger } from '../utils/logger.js';

export class ApiError extends Error {
  public statusCode: number;
  public errors: any[];

  constructor(statusCode: number, message: string, errors: any[] = []) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
    Object.setPrototypeOf(this, ApiError.prototype);
  }
}

const DATABASE_UNAVAILABLE_CODES = new Set(['P1000', 'P1001', 'P1002', 'P1003', 'P1008', 'P1017', 'P2024']);

export const isDatabaseUnavailable = (err: unknown): boolean =>
  err instanceof Prisma.PrismaClientInitializationError ||
  (err instanceof Prisma.PrismaClientKnownRequestError && DATABASE_UNAVAILABLE_CODES.has(err.code));

export const errorHandler = (
  err: Error | ApiError | Prisma.PrismaClientKnownRequestError,
  _req: Request,
  res: Response,
  _next: NextFunction
) => {
  let statusCode = 500;
  let message = 'Internal Server Error';
  let errors: any[] = [];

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
      const targetField = (err.meta?.target as string[])?.join(', ') || 'field';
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

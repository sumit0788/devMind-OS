import { ZodError } from 'zod';
import { ApiError } from './error.middleware.js';

export const validateRequest = (schema) => {
  return async (req, _res, next) => {
    try {
      await schema.parseAsync({
        body: req.body,
        query: req.query,
        params: req.params,
      });
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const formattedErrors = error.errors.map((e) => ({
          field: e.path.slice(1).join('.'),
          message: e.message,
        }));
        return next(new ApiError(400, 'Validation Error: Invalid request payload', formattedErrors));
      }
      next(error);
    }
  };
};

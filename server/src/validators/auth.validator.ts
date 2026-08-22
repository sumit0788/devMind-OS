import { z } from 'zod';

/**
 * Zod Schema for User Registration Request Body
 */
export const registerSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100, 'Name must be less than 100 characters'),
    email: z.string().trim().email('Invalid email address format'),
    password: z.string().min(8, 'Password must be at least 8 characters').max(128, 'Password must be less than 128 characters'),
  }),
});

/**
 * Zod Schema for User Login Request Body
 */
export const loginSchema = z.object({
  body: z.object({
    email: z.string().trim().email('Invalid email address format'),
    password: z.string().min(1, 'Password is required'),
  }),
});

/**
 * Zod Schema for Token Refresh Request Body
 */
export const refreshTokenSchema = z.object({
  body: z.object({
    refreshToken: z.string().min(1, 'Refresh token is required'),
  }),
});

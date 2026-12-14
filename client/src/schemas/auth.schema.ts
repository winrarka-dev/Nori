import { z } from 'zod'

export const RegisterSchema = z
  .object({
    email: z.email('Please enter a valid email'),
    username: z
      .string()
      .min(5, 'Username must be at least 5 characters')
      .max(18, 'Username must be at most 18 characters'),
    password: z
      .string()
      .min(6, 'Password must be at least 6 characters')
      .max(20, 'Password must be at most 20 characters'),
    confirm: z.string(),
  }) 
  .refine((data) => data.password === data.confirm, {
    message: 'Passwords do not match',
    path: ['confirm'],
  })

export const LoginSchema = z.object({
  email: z.email('Please enter a valid email'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});
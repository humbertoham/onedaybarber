import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().max(254).email(),
  password: z.string().min(8).max(72).refine((password) => Buffer.byteLength(password) <= 72),
});

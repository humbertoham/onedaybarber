import { z } from "zod";
import { idSchema } from "@/lib/scheduling";

export const haircutInput = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().min(2).max(500),
  characteristics: z.string().trim().min(2).max(500),
  displayOrder: z.int().min(0).max(10000),
  serviceId: idSchema.nullable(),
  photoAlt: z.string().trim().max(180).nullish(),
  isVisible: z.boolean(),
  approveDemo: z.boolean().optional(),
});

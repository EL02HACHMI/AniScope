import { z } from "zod";
import { watchPlatformIds } from "../src/shared/watch-availability.js";

export const outboundEventSchema = z.object({
  provider: z.enum(["amazon", ...watchPlatformIds]),
  animeId: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9:_-]{1,200}$/),
  language: z
    .string()
    .trim()
    .regex(/^[a-z]{2}(?:-[A-Z]{2})?$/)
    .max(8)
    .default("en"),
  placement: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]{1,40}$/)
    .default("detail-watch"),
});

export type OutboundEvent = z.infer<typeof outboundEventSchema>;

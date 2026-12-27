import { z } from "zod";

export const publishingPlatforms = ["Instagram", "Facebook", "YouTube", "TikTok", "LinkedIn", "X", "Pinterest", "Threads", "Snapchat"] as const;

const timezoneSchema = z.string().trim().min(1).max(80).refine((timezone) => {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}, "Use a valid IANA timezone.");

export const scheduleRequestSchema = z.object({
  draft: z.string().trim().min(20).max(15000),
  platforms: z.array(z.enum(publishingPlatforms)).min(1).max(publishingPlatforms.length)
    .refine((platforms) => new Set(platforms).size === platforms.length, "Select each platform only once."),
  scheduledAt: z.string().datetime({ offset: true }),
  timezone: timezoneSchema,
  idempotencyKey: z.string().uuid(),
}).superRefine((value, ctx) => {
  if (new Date(value.scheduledAt).getTime() <= Date.now()) {
    ctx.addIssue({ code: "custom", path: ["scheduledAt"], message: "Choose a future date and time." });
  }
});

export type ScheduleRequest = z.infer<typeof scheduleRequestSchema>;

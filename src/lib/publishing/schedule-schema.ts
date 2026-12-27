import { z } from "zod";

export const publishingPlatforms = ["Instagram", "Facebook", "YouTube", "TikTok", "LinkedIn", "X", "Pinterest", "Threads", "Snapchat"] as const;

export const scheduleRequestSchema = z.object({
  draft: z.string().trim().min(20).max(15000),
  platforms: z.array(z.enum(publishingPlatforms)).min(1).max(publishingPlatforms.length),
  scheduledAt: z.string().datetime({ offset: true }),
  timezone: z.string().trim().min(1).max(80),
  approvalStatus: z.literal("approved"),
  idempotencyKey: z.string().uuid(),
}).superRefine((value, ctx) => {
  if (new Date(value.scheduledAt).getTime() <= Date.now()) {
    ctx.addIssue({ code: "custom", path: ["scheduledAt"], message: "Choose a future date and time." });
  }
});

export type ScheduleRequest = z.infer<typeof scheduleRequestSchema>;

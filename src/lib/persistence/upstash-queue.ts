import "server-only";

import { Redis } from "@upstash/redis";

export type DurableScheduledJob = {
  id: string;
  workspaceId: string;
  createdBy: string;
  draft: string;
  platforms: string[];
  scheduledAt: string;
  timezone: string;
  approvalRecordId: string;
  status: "scheduled" | "cancelled" | "processing" | "awaiting_publisher" | "failed";
  claimedAt?: string;
  lastError?: string;
  createdAt: string;
};

const JOB_PREFIX = "sociaflow:publishing:job:";
const QUEUE_KEY = "sociaflow:publishing:scheduled";
const IDEMPOTENCY_PREFIX = "sociaflow:publishing:idempotency:";

let client: Redis | null = null;

export function isDurableQueueConfigured(): boolean {
  return Boolean(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN);
}

function getRedis(): Redis {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw new Error("Durable queue is not configured. Add the server-side Upstash REST URL and token.");
  if (!client) client = new Redis({ url, token });
  return client;
}

export async function saveScheduledJob(job: DurableScheduledJob): Promise<void> {
  const redis = getRedis();
  const reservation = await redis.set(
    IDEMPOTENCY_PREFIX + job.workspaceId + ":" + job.id,
    job.id,
    { nx: true, ex: 60 * 60 * 24 * 30 },
  );
  if (reservation !== "OK") throw new Error("This schedule ID has already been used.");
  try {
    const transaction = redis.multi();
    transaction.set(JOB_PREFIX + job.id, job);
    transaction.zadd(QUEUE_KEY, { score: Date.parse(job.scheduledAt), member: job.id });
    await transaction.exec();
  } catch (error) {
    await redis.del(IDEMPOTENCY_PREFIX + job.workspaceId + ":" + job.id);
    throw error;
  }
}

export async function getScheduledJob(jobId: string): Promise<DurableScheduledJob | null> {
  return await getRedis().get<DurableScheduledJob>(JOB_PREFIX + jobId);
}

export async function cancelScheduledJob(jobId: string, workspaceId: string): Promise<boolean> {
  const redis = getRedis();
  const job = await redis.get<DurableScheduledJob>(JOB_PREFIX + jobId);
  if (!job || job.workspaceId !== workspaceId || job.status !== "scheduled") return false;
  const cancelled: DurableScheduledJob = { ...job, status: "cancelled" };
  const transaction = redis.multi();
  transaction.set(JOB_PREFIX + jobId, cancelled);
  transaction.zrem(QUEUE_KEY, jobId);
  await transaction.exec();
  return true;
}

export async function listScheduledJobs(workspaceId: string, limit = 100): Promise<DurableScheduledJob[]> {
  const safeLimit = Math.max(1, Math.min(500, Math.floor(limit)));
  const redis = getRedis();
  const ids = await redis.zrange<string[]>(QUEUE_KEY, 0, safeLimit - 1);
  const jobs = await Promise.all(ids.map((id) => redis.get<DurableScheduledJob>(JOB_PREFIX + id)));
  return jobs.filter((job): job is DurableScheduledJob => Boolean(job && job.workspaceId === workspaceId && job.status === "scheduled"));
}


const CLAIM_DUE_SCRIPT = `
local ids = redis.call("ZRANGEBYSCORE", KEYS[1], "-inf", ARGV[1], "LIMIT", 0, ARGV[2])
local claimed = {}
for _, id in ipairs(ids) do
  local key = ARGV[3] .. id
  local raw = redis.call("GET", key)
  if raw then
    local job = cjson.decode(raw)
    if job.status == "scheduled" then
      job.status = "processing"
      job.claimedAt = ARGV[4]
      redis.call("SET", key, cjson.encode(job))
      redis.call("ZREM", KEYS[1], id)
      table.insert(claimed, id)
    else
      redis.call("ZREM", KEYS[1], id)
    end
  else
    redis.call("ZREM", KEYS[1], id)
  end
end
return claimed
`;

export async function claimDueScheduledJobs(limit = 10): Promise<DurableScheduledJob[]> {
  const safeLimit = Math.max(1, Math.min(50, Math.floor(limit)));
  const redis = getRedis();
  const ids = await redis.eval<string[]>(
    CLAIM_DUE_SCRIPT,
    [QUEUE_KEY],
    [String(Date.now()), String(safeLimit), JOB_PREFIX, new Date().toISOString()],
  );
  const jobs = await Promise.all((ids || []).map((id) => redis.get<DurableScheduledJob>(JOB_PREFIX + id)));
  return jobs.filter((job): job is DurableScheduledJob => Boolean(job && job.status === "processing"));
}

export async function finishScheduledJob(
  jobId: string,
  status: "awaiting_publisher" | "failed",
  lastError?: string,
): Promise<boolean> {
  const redis = getRedis();
  const key = JOB_PREFIX + jobId;
  const job = await redis.get<DurableScheduledJob>(key);
  if (!job || job.status !== "processing") return false;
  const updated: DurableScheduledJob = {
    ...job,
    status,
    ...(lastError ? { lastError: lastError.slice(0, 500) } : {}),
  };
  await redis.set(key, updated);
  return true;
}

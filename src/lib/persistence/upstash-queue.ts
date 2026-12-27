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
const PROCESSING_KEY = "sociaflow:publishing:processing";
const HISTORY_KEY = "sociaflow:publishing:history";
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
    transaction.zadd(HISTORY_KEY, { score: Date.parse(job.createdAt), member: job.id });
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
  const ids = (await redis.zrange(HISTORY_KEY, 0, safeLimit - 1, { rev: true })) as string[];
  const jobs = await Promise.all(ids.map((id) => redis.get<DurableScheduledJob>(JOB_PREFIX + id)));
  return jobs.filter((job): job is DurableScheduledJob => Boolean(job && job.workspaceId === workspaceId));
}


const CLAIM_DUE_SCRIPT = `
local now = tonumber(ARGV[1])
local expired = redis.call("ZRANGEBYSCORE", KEYS[2], "-inf", now, "LIMIT", 0, 100)
for _, expiredId in ipairs(expired) do
  local expiredKey = ARGV[3] .. expiredId
  local expiredRaw = redis.call("GET", expiredKey)
  if expiredRaw then
    local expiredJob = cjson.decode(expiredRaw)
    if expiredJob.status == "processing" then
      expiredJob.status = "scheduled"
      expiredJob.claimedAt = nil
      redis.call("SET", expiredKey, cjson.encode(expiredJob))
      redis.call("ZADD", KEYS[1], now, expiredId)
    end
  end
  redis.call("ZREM", KEYS[2], expiredId)
end
local ids = redis.call("ZRANGEBYSCORE", KEYS[1], "-inf", now, "LIMIT", 0, ARGV[2])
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
      redis.call("ZADD", KEYS[2], now + tonumber(ARGV[5]), id)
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
  const ids = (await redis.eval(
    CLAIM_DUE_SCRIPT,
    [QUEUE_KEY, PROCESSING_KEY],
    [String(Date.now()), String(safeLimit), JOB_PREFIX, new Date().toISOString(), String(5 * 60 * 1000)],
  )) as string[];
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
  const transaction = redis.multi();
  transaction.set(key, updated);
  transaction.zrem(PROCESSING_KEY, jobId);
  await transaction.exec();
  return true;
}

const RETRY_JOB_SCRIPT = `
local raw = redis.call("GET", KEYS[1])
if not raw then return 0 end
local job = cjson.decode(raw)
if job.workspaceId ~= ARGV[1] or job.status ~= "failed" then return 0 end
job.status = "scheduled"
job.lastError = nil
job.claimedAt = nil
redis.call("SET", KEYS[1], cjson.encode(job))
redis.call("ZADD", KEYS[2], tonumber(ARGV[2]), ARGV[3])
redis.call("ZREM", KEYS[3], ARGV[3])
return 1
`;

export async function retryFailedScheduledJob(jobId: string, workspaceId: string): Promise<boolean> {
  const result = await getRedis().eval(RETRY_JOB_SCRIPT, [JOB_PREFIX + jobId, QUEUE_KEY, PROCESSING_KEY], [workspaceId, String(Date.now()), jobId]);
  return Number(result) === 1;
}

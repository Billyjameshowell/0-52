import { Redis } from "@upstash/redis";

// Lazy init — only connect when env vars are present
let redis: Redis | null = null;

function getRedis(): Redis | null {
  if (redis) return redis;
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  redis = new Redis({ url, token });
  return redis;
}

// Simple hash for IP (no PII stored)
function hashIP(ip: string): string {
  let hash = 0;
  for (let i = 0; i < ip.length; i++) {
    hash = ((hash << 5) - hash + ip.charCodeAt(i)) | 0;
  }
  return hash.toString(36);
}

export async function trackPhotoView(photoId: string, ip?: string) {
  const r = getRedis();
  if (!r) return;

  try {
    // Total views
    await r.incr(`photo:${photoId}:views`);
    
    // Unique views via HyperLogLog
    if (ip) {
      await r.pfadd(`photo:${photoId}:uniques`, hashIP(ip));
    }
  } catch (e) {
    console.error("Stats tracking error:", e);
  }
}

export async function getPhotoStats(photoId: string): Promise<{ views: number; uniques: number }> {
  const r = getRedis();
  if (!r) return { views: 0, uniques: 0 };

  try {
    const [views, uniques] = await Promise.all([
      r.get<number>(`photo:${photoId}:views`),
      r.pfcount(`photo:${photoId}:uniques`),
    ]);
    return { views: views ?? 0, uniques: uniques ?? 0 };
  } catch (e) {
    console.error("Stats fetch error:", e);
    return { views: 0, uniques: 0 };
  }
}

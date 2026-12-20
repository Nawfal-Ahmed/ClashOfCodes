import { getRedisClient, isRedisReady } from "../config/redis.js";

export const CACHE_KEYS = {
  PUBLIC_LOBBIES: "lobbies:public",
  contestQuestions: (code) => `contest:${code.toUpperCase()}:questions`,
};

export const getCache = async (key) => {
  if (!isRedisReady()) return null;

  try {
    const client = getRedisClient();
    const raw = await client.get(key);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    console.error(`Redis cache GET failed (${key}):`, error.message);
    return null;
  }
};

export const setCache = async (key, value, ttlSeconds = 60) => {
  if (!isRedisReady()) return false;

  try {
    const client = getRedisClient();
    const ttl = Math.max(1, Math.floor(ttlSeconds));
    await client.set(key, JSON.stringify(value), { EX: ttl });
    return true;
  } catch (error) {
    console.error(`Redis cache SET failed (${key}):`, error.message);
    return false;
  }
};

export const deleteCache = async (...keys) => {
  if (!isRedisReady() || keys.length === 0) return false;

  try {
    const client = getRedisClient();
    await client.del(keys);
    return true;
  } catch (error) {
    console.error(`Redis cache DEL failed (${keys.join(", ")}):`, error.message);
    return false;
  }
};

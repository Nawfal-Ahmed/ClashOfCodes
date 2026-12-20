import { getRedisClient, isRedisReady } from "../config/redis.js";

// Atomic increment + TTL assignment to avoid keys persisting without expiry
const RATE_LIMIT_LUA = `
local current = redis.call("INCR", KEYS[1])
if current == 1 then
  redis.call("EXPIRE", KEYS[1], tonumber(ARGV[1]))
end
local ttl = redis.call("TTL", KEYS[1])
return { current, ttl }
`;

export const createRateLimiter = ({
  prefix,
  windowSeconds = 60,
  maxRequests = 10,
  message = "Too many requests. Please slow down and try again shortly.",
  keyFn = (req) => req.user?.id || req.ip,
}) => {
  return async (req, res, next) => {
    // Fail open if Redis is unavailable so core functionality stays up
    if (!isRedisReady()) {
      return next();
    }

    try {
      const client = getRedisClient();
      const identifier = keyFn(req);
      const key = `ratelimit:${prefix}:${identifier}`;

      const result = await client.eval(RATE_LIMIT_LUA, {
        keys: [key],
        arguments: [String(windowSeconds)],
      });

      const count = Number(result[0]);
      const ttl = Math.max(0, Number(result[1]));
      const remaining = Math.max(0, maxRequests - count);

      res.setHeader("X-RateLimit-Limit", String(maxRequests));
      res.setHeader("X-RateLimit-Remaining", String(remaining));

      if (count > maxRequests) {
        const retryAfter = ttl > 0 ? ttl : windowSeconds;
        res.setHeader("Retry-After", String(retryAfter));
        return res.status(429).json({
          message,
          retryAfter,
        });
      }

      return next();
    } catch (error) {
      console.error(`Redis rate limit error (${prefix}):`, error.message);
      return next();
    }
  };
};

// Protects local child_process execution and Piston API quota
export const executeRateLimiter = createRateLimiter({
  prefix: "execute",
  windowSeconds: 60,
  maxRequests: 15,
  message: "Code run limit reached (15 per minute). Please wait before running again.",
});

// Protects contest submission endpoint from spam
export const submitRateLimiter = createRateLimiter({
  prefix: "submit",
  windowSeconds: 60,
  maxRequests: 10,
  message: "Submission limit reached (10 per minute). Please wait before submitting again.",
});

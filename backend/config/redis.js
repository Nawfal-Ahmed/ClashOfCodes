import { createClient } from "redis";

let redisClient = null;
let lastErrorLogged = false;

export const connectRedis = async () => {
  const redisUrl = process.env.REDIS_URL;

  if (!redisUrl) {
    console.warn("REDIS_URL not set — running without Redis (caching & rate limiting disabled)");
    return null;
  }

  try {
    redisClient = createClient({
      url: redisUrl,
      socket: {
        reconnectStrategy: (retries) => {
          if (retries > 10) {
            return new Error("Redis max reconnection attempts reached");
          }
          return Math.min(retries * 200, 3000);
        },
      },
    });

    redisClient.on("error", (err) => {
      if (!lastErrorLogged) {
        console.error("Redis Error:", err.message);
        lastErrorLogged = true;
      }
    });

    redisClient.on("ready", () => {
      lastErrorLogged = false;
      console.log("Redis Connected");
    });

    await redisClient.connect();
    return redisClient;
  } catch (error) {
    console.error("Redis connection failed — continuing without Redis:", error.message);
    redisClient = null;
    return null;
  }
};

export const getRedisClient = () => redisClient;

export const isRedisReady = () => Boolean(redisClient && redisClient.isReady);

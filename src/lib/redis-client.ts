import { createClient, RedisClientType } from "redis";
import { withTimeout } from "./timeout";

// Redis Cloud connection
let redis: RedisClientType | null = null;

/** The longest one rate-limit (or health) check may spend on Redis, connecting included. */
export const REDIS_CHECK_TIMEOUT_MS = 2_000;
/** After a failure, how long we leave Redis alone and count in memory instead. */
export const REDIS_RETRY_AFTER_MS = 60_000;
let skipUntil = 0;

/**
 * Call after any Redis failure. It works as a circuit breaker: the broken client is thrown
 * away and Redis is not tried again for a while, so only the request that found the
 * problem pays for the wait.
 */
export function markRedisDown(client: RedisClientType): void {
  // Requests that were waiting on the same client report it too; once is enough.
  if (client !== redis) return;
  redis = null;
  skipUntil = Date.now() + REDIS_RETRY_AFTER_MS;
  try {
    client.removeAllListeners();
    // A late "error" event with nobody listening would crash the process.
    client.on("error", () => undefined);
    client.destroy();
  } catch {
    // destroy() complains if the client never opened; there is nothing left to close.
  }
}

// Socket options shared by both URL-based and host/port-based clients.
//
// - connectTimeout: give up on the initial TCP+TLS handshake after 2s. A dead Redis
//   hostname (e.g. a free-tier instance that got reclaimed during a long pause)
//   would otherwise hang every rate-limited request. It does not cover a server
//   that connects and then says nothing; the timeout around each check does that.
// - reconnectStrategy: () => false disables node-redis's automatic
//   reconnect loop. We don't want endless retries when Redis is gone; we
//   want fast, deterministic fallback to the in-memory limiter.
const REDIS_SOCKET_OPTS = {
  connectTimeout: REDIS_CHECK_TIMEOUT_MS,
  reconnectStrategy: () => false as const,
};

export function getRedisClient(): RedisClientType | null {
  // Only use Redis in production to avoid unnecessary fees in local development
  const isProduction = process.env.NODE_ENV === "production";

  if (!isProduction) {
    return null; // Always use in-memory for local development
  }

  // Redis failed a moment ago: do not make this request wait for it too.
  if (Date.now() < skipUntil) return null;

  // If already connected, return existing client
  if (redis) {
    return redis;
  }

  // Check if Redis is configured
  const redisUrl = process.env.REDIS_URL;
  const redisHost = process.env.REDIS_HOST;
  const redisPort = process.env.REDIS_PORT;
  const redisPassword = process.env.REDIS_PASSWORD;

  if (!redisUrl && (!redisHost || !redisPort)) {
    console.log("📝 Redis not configured, using in-memory rate limiting");
    return null;
  }

  try {
    // Parse Redis URL (format: redis://default:password@host:port or rediss:// for TLS)
    if (
      redisUrl &&
      (redisUrl.startsWith("redis://") || redisUrl.startsWith("rediss://"))
    ) {
      redis = createClient({
        url: redisUrl,
        socket: REDIS_SOCKET_OPTS,
      }) as RedisClientType;
    } else if (redisHost && redisPort) {
      // Use individual connection params (Redis Cloud format)
      const port = parseInt(redisPort);
      const useTls = port === 6380 || port === 18793; // Common TLS ports

      if (useTls) {
        redis = createClient({
          username: "default",
          password: redisPassword,
          socket: {
            host: redisHost,
            port: port,
            tls: true,
            ...REDIS_SOCKET_OPTS,
          },
        }) as RedisClientType;
      } else {
        redis = createClient({
          username: "default",
          password: redisPassword,
          socket: {
            host: redisHost,
            port: port,
            ...REDIS_SOCKET_OPTS,
          },
        }) as RedisClientType;
      }
    } else {
      console.log(
        "📝 Redis configuration incomplete, using in-memory rate limiting",
      );
      return null;
    }

    const created = redis;
    redis.on("error", (err) => {
      console.error("Redis connection error:", err);
    });

    redis.on("connect", () => {
      console.log("✅ Connected to Redis Cloud");
    });

    redis.on("ready", () => {
      console.log("✅ Redis client ready");
    });

    // Connect immediately
    redis.connect().catch((err) => {
      console.error("Failed to connect to Redis:", err);
      markRedisDown(created);
    });

    return redis;
  } catch (error) {
    console.error("Failed to initialize Redis client:", error);
    return null;
  }
}

// Graceful shutdown
export async function disconnectRedis() {
  if (redis) {
    await redis.quit();
    redis = null;
  }
}

// Health check
export async function checkRedisHealth(): Promise<boolean> {
  const client = getRedisClient();
  if (!client) return false;

  const ping = async () => {
    // Check if client is connected
    if (!client.isOpen) {
      await client.connect();
    }
    return client.ping();
  };

  try {
    return (
      (await withTimeout(ping(), REDIS_CHECK_TIMEOUT_MS, "Redis")) === "PONG"
    );
  } catch (error) {
    console.error("Redis health check failed:", error);
    markRedisDown(client);
    return false;
  }
}

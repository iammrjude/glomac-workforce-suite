import dns from "node:dns";
import mongoose from "mongoose";

type Cache = { conn: typeof mongoose | null; promise: Promise<typeof mongoose> | null };

// Reuse one connection across hot reloads and server requests.
const g = globalThis as unknown as { _workforceMongoose?: Cache };
const cache: Cache = g._workforceMongoose ?? { conn: null, promise: null };
g._workforceMongoose = cache;

export async function connect(): Promise<typeof mongoose> {
  if (cache.conn) return cache.conn;
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI is not set. Copy .env.example to .env.local and fill it in.");
  }
  // Optional: some networks' DNS can't answer the lookups a mongodb+srv:// address needs
  // (error "querySrv/queryTxt ESERVFAIL"). Setting MONGODB_DNS_SERVERS=8.8.8.8,1.1.1.1 uses those instead.
  const dnsServers = process.env.MONGODB_DNS_SERVERS?.split(",").map((s) => s.trim()).filter(Boolean);
  if (dnsServers?.length) {
    dns.setServers(dnsServers);
    dns.promises.setServers(dnsServers);
  }
  cache.promise ??= mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  try {
    cache.conn = await cache.promise;
  } catch (err) {
    cache.promise = null;
    // Throw a plain error with a clear message. The driver's own error carries objects
    // that Next.js can't show in its error page, and the cause is usually simple.
    const host = uri.replace(/\/\/[^@/]*@/, "//***@").replace(/\?.*$/, "");
    const reason = err instanceof Error ? err.message : String(err);
    throw new Error(`Can't connect to MongoDB at ${host} (${reason}). Is MongoDB running, and is MONGODB_URI in .env.local correct?`);
  }
  return cache.conn;
}

export async function disconnect(): Promise<void> {
  await mongoose.disconnect();
  cache.conn = null;
  cache.promise = null;
}

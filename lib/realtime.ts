import "server-only";
import { EventEmitter } from "node:events";
import { Client } from "pg";
import { db } from "@/lib/db";
import { sql } from "drizzle-orm";

/**
 * Live updates on plain PostgreSQL: changes are announced with NOTIFY on one
 * channel, every server process LISTENs and fans the message out to the open
 * Server-Sent Event connections. Works across several server processes.
 *
 * Topics:  kitchen · menu · session:<id> · order:<id>
 */
const CHANNEL = "lng_live";

type Live = { emitter: EventEmitter; client: Client | null; connecting: Promise<void> | null };
const g = globalThis as unknown as { lngLive?: Live };
const live: Live = (g.lngLive ??= { emitter: new EventEmitter().setMaxListeners(0), client: null, connecting: null });

async function ensureListener() {
  if (live.client) return;
  live.connecting ??= (async () => {
    // LISTEN needs a direct (unpooled) connection. Neon on Vercel provides DATABASE_URL_UNPOOLED.
    const client = new Client({ connectionString: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL });
    client.on("notification", (msg) => {
      if (!msg.payload) return;
      try {
        const { topic, kind } = JSON.parse(msg.payload) as { topic: string; kind: string };
        live.emitter.emit(topic, kind);
      } catch {}
    });
    const reset = () => {
      live.client = null;
      live.connecting = null;
      // Tell everyone to refetch; their EventSource will reconnect.
      live.emitter.emit("*reconnect", "reconnect");
    };
    client.on("error", reset);
    client.on("end", reset);
    await client.connect();
    await client.query(`LISTEN ${CHANNEL}`);
    live.client = client;
  })().catch((err) => {
    live.connecting = null;
    throw err;
  });
  await live.connecting;
}

/** Announce that something under `topic` changed. Listeners refetch what they need. */
export async function publish(topics: string[], kind = "changed") {
  await Promise.all(
    topics.map((topic) => db.execute(sql`SELECT pg_notify(${CHANNEL}, ${JSON.stringify({ topic, kind })})`)),
  );
}

/** A Server-Sent Events response that streams changes for the given topics. */
export async function sseResponse(topics: string[], signal: AbortSignal) {
  await ensureListener();
  const encoder = new TextEncoder();
  let cleanup = () => {};

  const stream = new ReadableStream({
    start(controller) {
      const send = (event: string, data: string) => {
        try {
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${data}\n\n`));
        } catch {}
      };
      const handlers = topics.map((topic) => {
        const fn = (kind: string) => send("change", JSON.stringify({ topic, kind }));
        live.emitter.on(topic, fn);
        return [topic, fn] as const;
      });
      const onReconnect = () => send("change", JSON.stringify({ topic: "*", kind: "reconnect" }));
      live.emitter.on("*reconnect", onReconnect);
      const heartbeat = setInterval(() => send("ping", "{}"), 25_000);

      send("ready", "{}");
      cleanup = () => {
        clearInterval(heartbeat);
        handlers.forEach(([t, fn]) => live.emitter.off(t, fn));
        live.emitter.off("*reconnect", onReconnect);
        try {
          controller.close();
        } catch {}
      };
      signal.addEventListener("abort", () => cleanup());
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

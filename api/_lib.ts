import type { IncomingMessage, ServerResponse } from "node:http";
import { createClient } from "@supabase/supabase-js";

export type ApiRequest = IncomingMessage & { body?: any };
export type ApiResponse = ServerResponse & {
  status(code: number): ApiResponse;
  json(body: unknown): void;
};

const ALLOWED_ORIGINS = [
  "https://localhost",
  "https://app.trackbirthdays.com"
];
const noSession = { auth: { persistSession: false, autoRefreshToken: false } };

export const adminClient = () =>
  createClient(
    process.env.VITE_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    noSession,
  );

export const anonClient = () =>
  createClient(
    process.env.VITE_SUPABASE_URL!,
    process.env.VITE_SUPABASE_ANON_KEY!,
    noSession,
  );

export function preflight(req: ApiRequest, res: ApiResponse): boolean {
  const origin = req.headers.origin;
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "POST");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  }
  if (req.method === "OPTIONS") {
    res.status(204).end();
    return true;
  }
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    res.status(405).json({ error: "Method not allowed" });
    return true;
  }
  return false;
}

export async function requireUser(req: ApiRequest, res: ApiResponse) {
  const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
  if (token) {
    const { data } = await adminClient().auth.getUser(token);
    if (data.user) return data.user;
  }
  res.status(401).json({ error: "Not signed in" });
  return null;
}

const hits = new Map<string, { count: number; reset: number }>();

export function clientIp(req: ApiRequest): string {
  const forwarded = req.headers["x-forwarded-for"];
  const value = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  return value?.split(",")[0]?.trim() || req.socket?.remoteAddress || "unknown";
}

export function rateLimited(
  res: ApiResponse,
  key: string,
  limit: number,
  windowMs: number,
): boolean {
  const now = Date.now();
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (v.reset <= now) hits.delete(k);
  }
  const entry = hits.get(key);
  if (!entry || entry.reset <= now) {
    hits.set(key, { count: 1, reset: now + windowMs });
    return false;
  }
  entry.count++;
  if (entry.count <= limit) return false;
  res.setHeader("Retry-After", String(Math.ceil((entry.reset - now) / 1000)));
  res.status(429).json({ code: "rate_limited", error: "Too many requests" });
  return true;
}

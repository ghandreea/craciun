// Test helpers for the local Supabase stack (`supabase start`).
// Users sign in exactly like real users: email one-time code, read from the local
// Mailpit inbox. No service key and no direct database writes are used.
import { createClient } from "@supabase/supabase-js";

export const SUPABASE_URL = process.env.SUPABASE_URL ?? "http://127.0.0.1:54321";
export const PUBLISHABLE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";
export const MAILPIT_URL = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";

export const uniq = () => Math.random().toString(36).slice(2, 8);

export function client() {
  return createClient(SUPABASE_URL, PUBLISHABLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
}

export async function latestCode(email, after) {
  for (let i = 0; i < 40; i++) {
    const res = await fetch(`${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`);
    const data = await res.json();
    const msg = (data.messages ?? []).find((m) => new Date(m.Created).getTime() >= after - 1000);
    if (msg) {
      const full = await (await fetch(`${MAILPIT_URL}/api/v1/message/${msg.ID}`)).json();
      const code = (full.HTML || "").match(/letter-spacing:4px">\s*(\d{6})\s*</);
      if (code) return code[1];
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`no code for ${email}`);
}

export async function latestLink(email, after) {
  for (let i = 0; i < 40; i++) {
    const res = await fetch(`${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`);
    const data = await res.json();
    const msg = (data.messages ?? []).find((m) => new Date(m.Created).getTime() >= after - 1000);
    if (msg) {
      const full = await (await fetch(`${MAILPIT_URL}/api/v1/message/${msg.ID}`)).json();
      const link = (full.HTML || "").match(/href="([^"]+)"/);
      if (link) return link[1].replace(/&amp;/g, "&");
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`no link for ${email}`);
}

export async function signIn(email) {
  const sb = client();
  const t = Date.now();
  const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
  if (error) throw error;
  const code = await latestCode(email, t);
  const { data, error: e2 } = await sb.auth.verifyOtp({ email, token: code, type: "email" });
  if (e2) throw e2;
  return { sb, user: data.user, session: data.session };
}

export async function rpc(sb, fn, args) {
  const { data, error } = await sb.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data;
}

export async function rpcError(sb, fn, args) {
  const { error } = await sb.rpc(fn, args);
  return error?.message ?? null;
}

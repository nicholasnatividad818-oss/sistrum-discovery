"use client";
// Keep tokens in HttpOnly cookies. Only the server talks to Supabase.
export function post(path: "link" | "logout", data: object = {}) {
  return fetch("/api/auth/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(15000),
  });
}
export async function validSession(owner: string) {
  const result = await fetch("/api/session", {
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  return result.ok && (await result.json()).id === owner;
}

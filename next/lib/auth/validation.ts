import { z } from "zod";
export const linkBody = z
  .object({ email: z.string().trim().max(254).email() })
  .strict();
export const callbackCode = z
  .string()
  .min(1)
  .max(1024)
  .regex(/^[a-zA-Z0-9_.~-]+$/);
export function validPost(request: Request, site: string) {
  return (
    request.headers.get("origin") === site &&
    request.headers.get("content-type")?.split(";")[0] === "application/json"
  );
}
export async function parseEmail(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  let size = 0,
    raw = "";
  const decoder = new TextDecoder();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if ((size += value.length) > 1024) {
        void reader.cancel();
        return null;
      }
      raw += decoder.decode(value, { stream: true });
    }
    return linkBody.safeParse(JSON.parse(raw + decoder.decode())).data?.email;
  } catch {
    return null;
  }
}
export function reply(status: number, data: object = {}) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
export const nonce = () => randomBytes(32).toString("base64url");
export function challenge(verifier: string) {
  return createHash("sha256").update(verifier, "ascii").digest("base64url");
}
export function matches(actual: string, expected: string) {
  return (
    /^[A-Za-z0-9_-]{43}$/.test(actual) &&
    /^[A-Za-z0-9_-]{43}$/.test(expected) &&
    timingSafeEqual(Buffer.from(actual), Buffer.from(expected))
  );
}

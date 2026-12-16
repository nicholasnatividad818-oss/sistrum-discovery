import { z } from "zod";
export const trackUrn = z.string().regex(/^soundcloud:tracks:[0-9]{1,24}$/);
export const artist = z.object({
  urn: z.string().regex(/^soundcloud:users:[0-9]{1,24}$/),
  username: z.string().trim().min(1).max(150),
  permalink_url: z
    .string()
    .regex(/^https:\/\/soundcloud\.com\/[a-zA-Z0-9_-]+$/),
});
export const song = z.object({
  urn: trackUrn,
  title: z.string().trim().min(1).max(300),
  genre: z.string().nullish(),
  user: artist,
  permalink_url: z
    .string()
    .regex(/^https:\/\/soundcloud\.com\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9_-]+$/),
  sharing: z.literal("public"),
  access: z.literal("playable"),
  streamable: z.literal(true),
  embeddable_by: z.string().optional(),
  policy: z.string().nullish(),
});
export function items(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  return (
    z.object({ collection: z.array(z.unknown()) }).safeParse(value).data
      ?.collection ?? []
  );
}

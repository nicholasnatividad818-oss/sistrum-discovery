export type Credentials = { id: string; secret: string };
export type PickTrack = {
  urn: string;
  artistUrn: string;
  title: string;
  artist: string;
  genre: string;
  color: string;
  url: string;
  profile: string;
  embed: boolean;
  independent: boolean;
};
export type Read = (
  path: string,
  params?: Record<string, string>,
) => Promise<unknown>;
export class ProviderError extends Error {
  constructor(public status: number) {
    super("SoundCloud unavailable");
  }
}

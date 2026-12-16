type Widget = {
  bind: (
    event: string,
    fn: (data: { currentPosition: number }) => void,
  ) => void;
  unbind: (event: string) => void;
  seekTo: (ms: number) => void;
  pause: () => void;
};
type API = {
  Widget: ((el: HTMLIFrameElement) => Widget) & {
    Events: Record<string, string>;
  };
};
declare global {
  interface Window {
    SC?: API;
  }
}
let loading: Promise<API> | undefined;
export function widget() {
  if (window.SC) return Promise.resolve(window.SC);
  return (loading ??= new Promise<API>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://w.soundcloud.com/player/api.js";
    const fail = () => {
      s.remove();
      loading = undefined;
      reject(Error("Player unavailable"));
    };
    s.onerror = fail;
    s.onload = () => (window.SC ? resolve(window.SC) : fail());
    document.head.append(s);
  }));
}

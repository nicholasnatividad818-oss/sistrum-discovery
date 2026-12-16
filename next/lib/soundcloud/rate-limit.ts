const windows = new Map<string, { until: number; count: number }>();
export function permit(id: string, now = Date.now()) {
  let w = windows.get(id);
  if (!w || w.until <= now) {
    for (const [key, value] of windows)
      if (value.until <= now) windows.delete(key);
    if (windows.size >= 5000) return false;
    w = { until: now + 60000, count: 0 };
    windows.set(id, w);
  }
  return ++w.count <= 20;
}

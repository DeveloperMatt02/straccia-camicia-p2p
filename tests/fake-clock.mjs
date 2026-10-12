// Orologio finto per i test: setTimeout/setInterval avanzano solo con advance().
export function fakeClock() {
  let now = 0, id = 0;
  const q = new Map();
  const timers = {
    setTimeout: (fn, ms = 0) => { q.set(++id, { at: now + ms, fn }); return id; },
    clearTimeout: k => q.delete(k),
    setInterval: (fn, ms) => { const k = ++id; const tick = () => { q.set(k, { at: now + ms, fn: () => { tick(); fn(); } }); }; tick(); return k; },
    clearInterval: k => q.delete(k),
  };
  return {
    now: () => now,
    timers,
    pending: () => q.size, // timer ancora in coda
    async advance(ms) {
      const end = now + ms;
      for (;;) {
        let next = null;
        for (const [k, v] of q) if (v.at <= end && (!next || v.at < next[1].at)) next = [k, v];
        if (!next) break;
        q.delete(next[0]); now = next[1].at; next[1].fn();
        await Promise.resolve(); await Promise.resolve();
      }
      now = end;
      await Promise.resolve(); await Promise.resolve();
    },
  };
}

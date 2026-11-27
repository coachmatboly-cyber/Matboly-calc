import { timingSafeEqual, randomInt } from "node:crypto";

const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", DAY = 864e5;
const json = (o, s = 200) => new Response(JSON.stringify(o), {
  status: s,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
});
export const normCode = c => {
  const s = String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  return s.startsWith("MAT") ? "MAT-" + s.slice(3) : s;
};
const same = (a, b) => {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
};
const mk = () => "MAT-" + Array.from({ length: 8 }, () => ALPHA[randomInt(ALPHA.length)]).join("");

// store: { get(key), set(key,obj), del(key), keys() }
export async function handle(path, b, { store, adminKey, appHtml, now = Date.now() }) {
  if (path === "open") {
    const code = normCode(b.code), dev = String(b.device || "");
    if (code.length < 8 || dev.length < 16 || dev.length > 80) return json({ ok: false, reason: "invalid" });
    const r = await store.get(code);
    if (!r) return json({ ok: false, reason: "invalid" });
    if (r.device && r.device !== dev) return json({ ok: false, reason: "device" });
    if (!r.device) {
      r.device = dev;
      if (!r.expiresAt) { r.activatedAt = now; r.expiresAt = now + r.days * DAY; }
      await store.set(code, r);
    }
    if (now > r.expiresAt) return json({ ok: false, reason: "expired", expiresAt: r.expiresAt });
    return json({ ok: true, html: appHtml(), expiresAt: r.expiresAt });
  }

  if (!path.startsWith("admin/")) return json({ ok: false, reason: "notfound" }, 404);
  if (!adminKey) return json({ ok: false, reason: "nokey" }, 500);
  if (!same(b.key || "", adminKey)) return json({ ok: false, reason: "auth" }, 401);
  const act = path.slice(6), code = normCode(b.code);

  if (act === "list") {
    const rows = [];
    for (const k of await store.keys()) {
      const r = await store.get(k);
      if (r) rows.push({ code: k, name: r.name, days: r.days, createdAt: r.createdAt,
        activatedAt: r.activatedAt, expiresAt: r.expiresAt, bound: !!r.device });
    }
    rows.sort((a, c) => c.createdAt - a.createdAt);
    return json({ ok: true, rows, now });
  }
  if (act === "create") {
    const days = Math.min(400, Math.max(1, parseInt(b.days) || 30));
    const name = String(b.name || "").trim().slice(0, 60) || "عميل";
    let c; do { c = mk(); } while (await store.get(c));
    await store.set(c, { name, days, createdAt: now, device: null, activatedAt: null, expiresAt: null });
    return json({ ok: true, code: c, name, days });
  }
  const r = await store.get(code);
  if (!r) return json({ ok: false, reason: "invalid" }, 404);
  if (act === "reset") { r.device = null; await store.set(code, r); return json({ ok: true }); }
  if (act === "extend") {
    const n = Math.min(400, Math.max(1, parseInt(b.days) || 30));
    if (r.expiresAt) r.expiresAt = Math.max(r.expiresAt, now) + n * DAY; else r.days += n;
    await store.set(code, r); return json({ ok: true });
  }
  if (act === "delete") { await store.del(code); return json({ ok: true }); }
  return json({ ok: false, reason: "notfound" }, 404);
}

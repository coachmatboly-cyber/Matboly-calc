import { getStore } from "@netlify/blobs";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { handle } from "./lib.mjs";

const mkStore = () => {
  const s = getStore({ name: "codes", consistency: "strong" });
  return {
    get: k => s.get(k, { type: "json" }),
    set: (k, v) => s.setJSON(k, v),
    del: k => s.delete(k),
    keys: async () => (await s.list()).blobs.map(b => b.key),
  };
};

let html;
const appHtml = () => {
  if (html) return html;
  for (const base of [process.env.LAMBDA_TASK_ROOT, process.cwd(), "."]) {
    try { return (html = readFileSync(join(base || ".", "private/app.html"), "utf8")); } catch {}
  }
  throw new Error("private/app.html not found");
};

export default async (req) => {
  if (req.method !== "POST") return new Response("Not found", { status: 404 });
  const path = new URL(req.url).pathname.replace(/^\/api\//, "");
  let body = {};
  try { body = await req.json(); } catch {}
  try {
    return await handle(path, body, { store: mkStore(), adminKey: process.env.ADMIN_KEY, appHtml });
  } catch (e) {
    console.error(e);
    return Response.json({ ok: false, reason: "server" }, { status: 500 });
  }
};

export const config = { path: "/api/*" };

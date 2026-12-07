import { getStore } from "@netlify/blobs";

const store = getStore({ name: "wholesale-crm", region: "us-east-2" });
const key = "crm-state";
const headers = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers });

export default async (request) => {
  try {
    if (request.method === "GET") {
      const record = await store.getWithMetadata(key, { type: "json", consistency: "strong" });
      return reply({ state: record?.data ?? null, etag: record?.etag ?? null, updatedAt: record?.metadata?.updatedAt ?? null });
    }
    if (request.method !== "PUT") return reply({ error: "Method not allowed" }, 405);
    const state = await request.json();
    if (!state || !Array.isArray(state.prospects) || !Array.isArray(state.deals) || !Array.isArray(state.sellers) || !Array.isArray(state.buyers)) {
      return reply({ error: "Invalid CRM state" }, 400);
    }
    const options = { metadata: { updatedAt: new Date().toISOString() } };
    const expected = request.headers.get("x-crm-if-match");
    if (expected) options.onlyIfMatch = expected;
    else if (request.headers.get("x-crm-if-none-match") === "*") options.onlyIfNew = true;
    else return reply({ error: "Missing version guard" }, 428);
    const saved = await store.setJSON(key, state, options);
    if (!saved.modified) return reply({ error: "Version conflict" }, 409);
    return reply({ ok: true, etag: saved.etag, updatedAt: options.metadata.updatedAt });
  } catch (error) {
    return reply({ error: "CRM storage request failed" }, 500);
  }
};

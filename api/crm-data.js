import { put, head } from '@vercel/blob';

const BLOB_PATH = 'crm-state.json';
const headers = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };
const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers });

export const config = { runtime: 'edge' };

export default async function handler(req) {
  try {
    if (req.method === 'GET') {
      let meta;
      try { meta = await head(BLOB_PATH); } catch { meta = null; }
      if (!meta) return reply({ state: null, etag: null, updatedAt: null });
      const res = await fetch(meta.downloadUrl);
      const state = await res.json();
      return reply({ state, etag: meta.uploadedAt, updatedAt: meta.uploadedAt });
    }
    if (req.method !== 'PUT') return reply({ error: 'Method not allowed' }, 405);
    const state = await req.json();
    if (!state || !Array.isArray(state.prospects) || !Array.isArray(state.deals) ||
        !Array.isArray(state.sellers) || !Array.isArray(state.buyers)) {
      return reply({ error: 'Invalid CRM state' }, 400);
    }
    const updatedAt = new Date().toISOString();
    await put(BLOB_PATH, JSON.stringify(state), {
      access: 'private', allowOverwrite: true, contentType: 'application/json',
    });
    return reply({ ok: true, etag: updatedAt, updatedAt });
  } catch (err) {
    return reply({ error: 'CRM storage request failed' }, 500);
  }
}

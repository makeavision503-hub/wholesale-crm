import { put, list } from '@vercel/blob';

const BLOB_PATH = 'crm-state.json';

function send(res, body, status = 200) {
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.status(status).end(JSON.stringify(body));
}

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const { blobs } = await list({ prefix: BLOB_PATH, limit: 1 });
      const blob = blobs[0];
      if (!blob) return send(res, { state: null, etag: null, updatedAt: null });
      const r = await fetch(blob.downloadUrl);
      const state = await r.json();
      return send(res, { state, etag: blob.uploadedAt, updatedAt: blob.uploadedAt });
    }

    if (req.method !== 'PUT') return send(res, { error: 'Method not allowed' }, 405);

    const state = req.body;
    if (!state || !Array.isArray(state.prospects) || !Array.isArray(state.deals) ||
        !Array.isArray(state.sellers) || !Array.isArray(state.buyers)) {
      return send(res, { error: 'Invalid CRM state' }, 400);
    }

    const updatedAt = new Date().toISOString();
    await put(BLOB_PATH, JSON.stringify(state), {
      access: 'private',
      allowOverwrite: true,
      contentType: 'application/json',
    });

    return send(res, { ok: true, etag: updatedAt, updatedAt });
  } catch (err) {
    return send(res, { error: err?.message || String(err) }, 500);
  }
}

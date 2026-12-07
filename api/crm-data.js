// Uses Vercel Blob HTTP API directly — no SDK version dependency

const BLOB_PATH = 'crm-state.json';
const BLOB_API = 'https://blob.vercel-storage.com';

function blobHeaders(extra = {}) {
  return {
    'Authorization': `Bearer ${process.env.BLOB_READ_WRITE_TOKEN}`,
    'x-api-version': '7',
    ...extra,
  };
}

function send(res, body, status = 200) {
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.status(status).end(JSON.stringify(body));
}

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const listRes = await fetch(`${BLOB_API}?prefix=${BLOB_PATH}&limit=1`, {
        headers: blobHeaders(),
      });
      const listData = await listRes.json();
      const blob = listData.blobs?.[0];
      if (!blob) return send(res, { state: null, etag: null, updatedAt: null });
      const r = await fetch(blob.downloadUrl, {
        headers: { 'Authorization': `Bearer ${process.env.BLOB_READ_WRITE_TOKEN}` },
      });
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
    const putRes = await fetch(`${BLOB_API}/${BLOB_PATH}`, {
      method: 'PUT',
      headers: blobHeaders({
        'content-type': 'application/json',
        'x-access': 'private',
        'x-allow-overwrite': '1',
      }),
      body: JSON.stringify(state),
    });

    if (!putRes.ok) {
      const errText = await putRes.text();
      return send(res, { error: `Blob PUT failed: ${errText}` }, 500);
    }

    return send(res, { ok: true, etag: updatedAt, updatedAt });
  } catch (err) {
    return send(res, { error: err?.message || String(err) }, 500);
  }
}

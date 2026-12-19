'use strict';

const { parseBody, webhookAuthorized, upsertPost, publicPost, postsCol, slugify, isTestPayload } = require('../_lib/blog');

function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, X-Blog-Webhook-Secret');
}

module.exports = async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  if (req.method === 'GET') {
    res.status(405).json({ ok: false });
    return;
  }

  if (!process.env.BLOG_WEBHOOK_SECRET) {
    res.status(503).json({ ok: false, error: 'BLOG_WEBHOOK_SECRET no está configurado' });
    return;
  }
  if (!webhookAuthorized(req)) {
    res.status(401).json({ ok: false, error: 'No autorizado' });
    return;
  }

  try {
    if (req.method === 'DELETE') {
      const body = parseBody(req);
      const slug = slugify((req.query && req.query.slug) || body.slug || '');
      if (!slug || slug === 'articulo') {
        res.status(400).json({ ok: false, error: 'Falta slug' });
        return;
      }
      const col = await postsCol();
      await col.updateOne({ slug: slug }, { $set: { status: 'archived', updatedAt: new Date() } });
      res.status(200).json({ ok: true, slug: slug, status: 'archived' });
      return;
    }

    if (req.method !== 'POST' && req.method !== 'PUT' && req.method !== 'PATCH') {
      res.status(405).json({ ok: false, error: 'Method Not Allowed' });
      return;
    }

    const body = parseBody(req);
    if (isTestPayload(body)) {
      res.status(200).json({ ok: true, test: true });
      return;
    }
    const result = await upsertPost(body, { partial: req.method === 'PATCH' });
    res.status(result.created ? 201 : 200).json({
      ok: true,
      created: result.created,
      slug: result.doc.slug,
      status: result.doc.status,
      url: (process.env.SITE_ORIGIN || 'https://www.s-35.com.mx').replace(/\/$/, '') + '/laboratorio/articulos/' + result.doc.slug,
      post: publicPost(result.doc),
    });
  } catch (err) {
    const code = err && err.statusCode ? err.statusCode : 500;
    console.error('blog webhook', err);
    res.status(code).json({ ok: false, error: err.message || 'Error del servidor' });
  }
};

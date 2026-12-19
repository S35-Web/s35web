'use strict';

const { listPublished, getPublishedBySlug, publicPost, listCard } = require('../_lib/blog');

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    res.status(405).json({ ok: false, error: 'Method Not Allowed' });
    return;
  }
  try {
    const slug = req.query && req.query.slug ? String(req.query.slug) : '';
    if (slug) {
      const doc = await getPublishedBySlug(slug);
      if (!doc) {
        res.status(404).json({ ok: false, error: 'No encontrado' });
        return;
      }
      res.status(200).json({ ok: true, post: publicPost(doc) });
      return;
    }
    const posts = await listPublished(100);
    const material = req.query && req.query.material ? String(req.query.material) : '';
    let items = posts.map(listCard).filter(Boolean);
    if (material) {
      const { postsRelatedToMaterial } = require('../_lib/blog-materials');
      items = postsRelatedToMaterial(items, material);
    }
    res.status(200).json({ ok: true, items: items });
  } catch (err) {
    console.error('blog posts', err);
    res.status(500).json({ ok: false, error: 'Error del servidor' });
  }
};

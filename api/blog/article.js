'use strict';

const { getPublishedBySlug, relatedPosts, publicPost } = require('../_lib/blog');
const { renderArticle, renderNotFound } = require('../_lib/blog-html');

function readSlug(req) {
  if (req.query && req.query.slug) return String(req.query.slug);
  const path = String((req.url || '').split('?')[0]);
  const parts = path.split('/').filter(Boolean);
  return parts[parts.length - 1] || '';
}

module.exports = async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405;
    res.setHeader('Allow', 'GET, HEAD');
    res.end('Method Not Allowed');
    return;
  }
  const slug = readSlug(req);
  if (!slug || slug === 'article') {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(renderNotFound());
    return;
  }
  try {
    const doc = await getPublishedBySlug(slug);
    if (!doc) {
      res.statusCode = 404;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, s-maxage=30');
      res.end(renderNotFound());
      return;
    }
    const related = await relatedPosts(doc, 3);
    const html = renderArticle(publicPost(doc), related);
    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    res.end(html);
  } catch (err) {
    console.error('blog article', err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end('<!DOCTYPE html><html lang="es-MX"><head><meta charset="utf-8"><title>Blog S-35</title></head><body><p>El artículo no está disponible por el momento.</p></body></html>');
  }
};

'use strict';

const { listPublished } = require('../_lib/blog');
const { renderIndex } = require('../_lib/blog-html');

module.exports = async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405;
    res.setHeader('Allow', 'GET, HEAD');
    res.end('Method Not Allowed');
    return;
  }
  try {
    const posts = await listPublished(60);
    const html = renderIndex(posts);
    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    res.end(html);
  } catch (err) {
    console.error('blog index', err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end('<!DOCTYPE html><html lang="es-MX"><head><meta charset="utf-8"><title>Blog S-35</title></head><body><p>El blog no está disponible por el momento.</p></body></html>');
  }
};

'use strict';

const { listPublished, buildRss } = require('../_lib/blog');

module.exports = async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405;
    res.end('Method Not Allowed');
    return;
  }
  try {
    const posts = await listPublished(50);
    const xml = buildRss(posts);
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/rss+xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=600');
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    res.end(xml);
  } catch (err) {
    console.error('blog rss', err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('RSS no disponible');
  }
};

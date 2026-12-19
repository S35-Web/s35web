'use strict';

const { listPublished, buildBlogSitemap } = require('../_lib/blog');

module.exports = async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405;
    res.end('Method Not Allowed');
    return;
  }
  try {
    const posts = await listPublished(200);
    const xml = buildBlogSitemap(posts);
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=600');
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    res.end(xml);
  } catch (err) {
    console.error('blog sitemap', err);
    res.statusCode = 500;
    res.end('<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>');
  }
};

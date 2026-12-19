'use strict';

const { listPublished } = require('../_lib/blog');
const { renderHub } = require('../_lib/blog-html');

module.exports = async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405;
    res.end('Method Not Allowed');
    return;
  }
  try {
    const posts = await listPublished(6);
    const html = renderHub(posts);
    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    res.end(html);
  } catch (err) {
    console.error('laboratorio hub', err);
    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(renderHub([]));
  }
};

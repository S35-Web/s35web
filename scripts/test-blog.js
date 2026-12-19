#!/usr/bin/env node
'use strict';

const {
  slugify,
  markdownToHtml,
  sanitizeHtml,
  normalizeIncoming,
  normalizeStatus,
  unwrapPayload,
  readingMinutes,
  buildRss,
  buildBlogSitemap,
  webhookAuthorized,
  whatsappUrl,
  xmlEscape,
} = require('../api/_lib/blog');

function assert(cond, msg) {
  if (!cond) {
    console.error('FAIL', msg);
    process.exit(1);
  }
}

function eq(actual, expected, msg) {
  if (actual !== expected) {
    console.error('FAIL', msg, 'got', JSON.stringify(actual), 'expected', JSON.stringify(expected));
    process.exit(1);
  }
}

eq(slugify('Estuco hidrófugo en fachadas'), 'estuco-hidrofugo-en-fachadas', 'slugify acentos');
eq(slugify('  Waxtard / Extra Anclaje  '), 'waxtard-extra-anclaje', 'slugify símbolos');
eq(slugify(''), 'articulo', 'slugify vacío');

const md = markdownToHtml('# Título\n\nPárrafo con **negrita** y [ficha](/productos).\n\n- uno\n- dos');
assert(md.indexOf('<h2>Título</h2>') !== -1, 'md h1→h2');
assert(md.indexOf('<strong>negrita</strong>') !== -1, 'md bold');
assert(md.indexOf('<a href="/productos"') !== -1, 'md link');
assert(md.indexOf('<li>uno</li>') !== -1, 'md list');

const dirty = sanitizeHtml('<p>ok</p><script>alert(1)</script><img src="x" onerror="alert(1)"><svg onload="alert(1)"></svg>');
assert(dirty.indexOf('<script') === -1, 'sin script');
assert(dirty.indexOf('onerror') === -1, 'sin onerror');
assert(dirty.indexOf('<svg') === -1, 'sin svg');
assert(dirty.indexOf('<p>ok</p>') !== -1, 'conserva p');
assert(sanitizeHtml('<SCRIPT SRC=x>').indexOf('<SCRIPT') === -1, 'script mayúsculas');

const mdImg = markdownToHtml('Foto ![muro](/Assets/muro.jpg) y [ficha](/productos).');
assert(mdImg.indexOf('<img src="/Assets/muro.jpg" alt="muro">') !== -1, 'md imagen');
assert(mdImg.indexOf('!<a') === -1, 'md imagen no se vuelve enlace');
assert(mdImg.indexOf('<a href="/productos"') !== -1, 'md link sigue');

eq(normalizeStatus('draft'), 'draft', 'status draft');
eq(normalizeStatus('borrador'), 'draft', 'status borrador');
eq(normalizeStatus('publish'), 'published', 'status publish');
eq(normalizeStatus('deleted'), 'archived', 'status deleted');

const nested = unwrapPayload({ data: { title: 'A', html: '<p>x</p>' } });
eq(nested.title, 'A', 'unwrap data.title');

const post = normalizeIncoming({
  title: 'Cómo aplicar Basecoat Plus',
  markdown: '## Superficie\n\nLimpie y humedezca el sustrato.',
  tags: 'Panel System, basecoat',
  cover_image: 'https://www.s-35.com.mx/Assets/Logotipo_Principal.png',
});
eq(post.slug, 'como-aplicar-basecoat-plus', 'slug desde título');
eq(post.status, 'published', 'default published');
eq(post.category, 'Panel System', 'categoría desde primer tag');
assert(post.contentHtml.indexOf('<h3>Superficie</h3>') !== -1, 'markdown en contenido');
assert(post.readingMinutes >= 1, 'reading time');
assert(readingMinutes('<p>palabra '.repeat(400) + '</p>') >= 2, 'reading ~400 words');

const same = normalizeIncoming({ title: 'Cómo aplicar Basecoat Plus', slug: 'como-aplicar-basecoat-plus', html: '<p>x</p>' });
eq(same.slug, post.slug, 'upsert idempotente por slug');

process.env.BLOG_WEBHOOK_SECRET = 'test-secret-blog-s35';
assert(webhookAuthorized({ headers: { authorization: 'Bearer test-secret-blog-s35' } }), 'bearer ok');
assert(webhookAuthorized({ headers: { 'x-blog-webhook-secret': 'test-secret-blog-s35' } }), 'header ok');
assert(!webhookAuthorized({ headers: { authorization: 'Bearer wrong' } }), 'bearer bad');
assert(!webhookAuthorized({ headers: {} }), 'sin auth');

const wa = whatsappUrl('Microconcreto aparente');
assert(wa.indexOf('https://wa.me/526671681538?text=') === 0, 'whatsapp número');
assert(decodeURIComponent(wa).indexOf('Microconcreto aparente') !== -1, 'whatsapp título');

eq(xmlEscape('a < b & "c"'), 'a &lt; b &amp; &quot;c&quot;', 'xml escape');

const rss = buildRss([{
  slug: 'nota',
  title: 'Nota <técnica>',
  excerpt: 'Resumen',
  publishedAt: '2026-12-19T00:00:00.000Z',
  coverImage: 'https://example.com/c.jpg',
}]);
assert(rss.indexOf('<rss version="2.0"') !== -1, 'rss version');
assert(rss.indexOf('/blog/nota') !== -1, 'rss link');
assert(rss.indexOf('Nota &lt;técnica&gt;') !== -1, 'rss title escaped');
assert(rss.indexOf('es-mx') !== -1, 'rss lang');

const sm = buildBlogSitemap([{ slug: 'nota', publishedAt: '2026-12-19T00:00:00.000Z' }]);
assert(sm.indexOf('/blog</loc>') !== -1, 'sitemap index');
assert(sm.indexOf('/blog/nota') !== -1, 'sitemap post');

const { renderIndex, renderArticle } = require('../api/_lib/blog-html');
const evil = renderArticle({
  slug: 'x',
  title: 'Nota</script><script>alert(1)</script>',
  excerpt: 'ok',
  contentHtml: '<p>ok</p>',
  tags: [],
  publishedAt: '2026-12-19T00:00:00.000Z',
  readingMinutes: 1,
  author: 'Productos S-35',
}, []);
assert(evil.indexOf('</script><script>alert') === -1, 'json-ld no cierra script');
assert(evil.indexOf('\\u003c/script>') !== -1 || evil.indexOf('\\u003cscript') !== -1, 'json-ld escapa <');

const idx = renderIndex([{
  slug: 'destacado',
  title: 'Artículo destacado',
  excerpt: 'Resumen',
  category: 'Estucos',
  tags: ['Waxtard'],
  publishedAt: '2026-12-19T00:00:00.000Z',
  readingMinutes: 2,
}]);
assert(idx.indexOf('class="bl-featured"') !== -1, 'featured');
assert(idx.indexOf('data-title="artículo destacado"') !== -1 || idx.indexOf('data-title="art') !== -1, 'featured filtrable');

console.log('OK blog unit tests');

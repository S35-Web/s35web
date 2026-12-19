#!/usr/bin/env node
'use strict';

const {
  slugify,
  markdownToHtml,
  sanitizeHtml,
  normalizeIncoming,
  normalizeStatus,
  unwrapPayload,
  isTestPayload,
  mergePostUpdate,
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
eq(normalizeStatus(undefined), undefined, 'status omitido');
eq(normalizeStatus('banana'), null, 'status desconocido no es published');

const nested = unwrapPayload({ data: { title: 'A', html: '<p>x</p>' } });
eq(nested.title, 'A', 'unwrap data.title');

const post = normalizeIncoming({
  title: 'Cómo aplicar Basecoat Plus',
  markdown: '## Superficie\n\nLimpie y humedezca el sustrato.',
  tags: 'Panel System, basecoat',
  cover_image: 'https://www.s-35.com.mx/Assets/Logotipo_Principal.png',
});
eq(post.slug, 'como-aplicar-basecoat-plus', 'slug desde título');
eq(post.status, undefined, 'status omitido no se fuerza a published');
eq(post.category, 'Panel System', 'categoría desde primer tag');
eq(mergePostUpdate(null, {
  title: 'Cómo aplicar Basecoat Plus',
  markdown: 'x',
}).merged.status, 'published', 'alta nueva default published');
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
assert(rss.indexOf('/laboratorio/articulos/nota') !== -1, 'rss link');
assert(rss.indexOf('Nota &lt;técnica&gt;') !== -1, 'rss title escaped');
assert(rss.indexOf('es-mx') !== -1, 'rss lang');

const sm = buildBlogSitemap([{ slug: 'nota', publishedAt: '2026-12-19T00:00:00.000Z' }]);
assert(sm.indexOf('/laboratorio/articulos</loc>') !== -1, 'sitemap index');
assert(sm.indexOf('/laboratorio/articulos/nota') !== -1, 'sitemap post');
assert(sm.indexOf('/laboratorio/img/og-laboratorio.jpg') !== -1, 'sitemap imagen og');
assert(sm.indexOf('xmlns:image') !== -1, 'sitemap image ns');

const { renderHub, renderIndex, renderArticle } = require('../api/_lib/blog-html');
const { relatedMaterialsForPost } = require('../api/_lib/blog-materials');
const { articleUrl } = require('../api/_lib/blog');
const fs = require('fs');
const path = require('path');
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
assert(idx.indexOf('https://www.s-35.com.mx/laboratorio/articulos') !== -1, 'index canonical articulos');
assert(idx.indexOf('og:locale') !== -1, 'index og locale');
assert(idx.indexOf('twitter:card') !== -1, 'index twitter');
assert(idx.indexOf('s35web.vercel.app') === -1, 'index sin vercel.app');
assert(idx.indexOf('Artículos · Noticias y avances') !== -1, 'index etiqueta editorial');
assert(idx.indexOf('/laboratorio/img/og-laboratorio.jpg') !== -1, 'index og editorial');
assert(idx.indexOf('og:image:width') !== -1, 'index og width');
assert(idx.indexOf('id="blogNewsletter"') !== -1, 'index newsletter id');
assert(idx.indexOf('id="blogEmail"') !== -1, 'index newsletter email');
assert(idx.indexOf('id="blogNewsStatus"') !== -1, 'index newsletter status');
assert(idx.indexOf('id="blogNone"') !== -1, 'index none id');
assert(idx.indexOf('pillar-articulos.webp') !== -1, 'index fallback imagen');
assert(idx.indexOf('bl-index-nav') !== -1, 'index categorías laterales');

const hub = renderHub([{
  slug: 'destacado',
  title: 'Artículo destacado',
  excerpt: 'Resumen',
  publishedAt: '2026-12-19T00:00:00.000Z',
  readingMinutes: 2,
}]);
assert(hub.indexOf('rel="canonical" href="https://www.s-35.com.mx/laboratorio"') !== -1, 'hub canonical');
assert(hub.indexOf('"@type":"CollectionPage"') !== -1, 'hub CollectionPage');
assert(hub.indexOf('Compendio de materiales') !== -1, 'hub materiales');
assert(hub.indexOf('/laboratorio/articulos') !== -1, 'hub enlace articulos');
assert(hub.indexOf('s35web.vercel.app') === -1, 'hub sin vercel.app');
assert(hub.indexOf('/laboratorio/img/hero-laboratorio.webp') !== -1, 'hub hero imagen');
assert(hub.indexOf('fetchpriority="high"') !== -1, 'hub hero fetchpriority');
assert(hub.indexOf('rel="preload" as="image"') !== -1, 'hub preload hero');
assert(hub.indexOf('/laboratorio/img/og-laboratorio.jpg') !== -1, 'hub og editorial');
assert(hub.indexOf('primaryImageOfPage') !== -1, 'hub json-ld image');
assert(hub.indexOf('01 — Artículos') !== -1, 'hub 01 artículos');
assert(hub.indexOf('02 — Compendio de materiales') !== -1, 'hub 02 materiales');
assert(hub.indexOf('03 — Investigación y metodología') !== -1, 'hub 03 metodología');
assert(hub.indexOf('pillar-materiales.webp') !== -1, 'hub pilar materiales');
assert(hub.indexOf('pillar-metodologia.webp') !== -1, 'hub pilar metodología');
assert(hub.indexOf('id="blogNewsletter"') !== -1, 'hub newsletter');
assert((hub.match(/id="blogNewsletter"/g) || []).length === 1, 'hub un solo formulario');
assert(hub.indexOf('wa.me/526671681538') !== -1, 'hub whatsapp');
assert((hub.split('Artículos · Noticias y avances').length - 1) <= 1, 'hub no duplica kicker artículos');

const emptyHub = renderHub([]);
assert(emptyHub.indexOf('Próximamente: notas editoriales de Laboratorio') !== -1, 'hub vacío editorial');
assert(emptyHub.indexOf('pillar-articulos.webp') !== -1, 'hub vacío imagen');
assert((emptyHub.split('Artículos · Noticias y avances').length - 1) <= 1, 'hub vacío un kicker');
assert(emptyHub.indexOf('id="blogNewsletter"') !== -1, 'hub vacío boletín fuera del pilar');
assert(emptyHub.indexOf('id="boletin"') !== -1, 'hub franja boletín');
eq(articleUrl('mi-nota'), 'https://www.s-35.com.mx/laboratorio/articulos/mi-nota', 'articleUrl');

const relatedHtml = renderArticle({
  slug: 'cal-en-estucos',
  title: 'Cal hidratada en estucos',
  excerpt: 'Uso de cal',
  contentHtml: '<p>ok</p>',
  tags: ['cal'],
  publishedAt: '2026-12-19T00:00:00.000Z',
  readingMinutes: 1,
  author: 'Productos S-35',
}, []);
assert(relatedHtml.indexOf('BlogPosting') !== -1, 'article BlogPosting');
assert(relatedHtml.indexOf('Fichas de materiales relacionadas') !== -1, 'article fichas relacionadas');
assert(relatedHtml.indexOf('/laboratorio/materials/cal') !== -1, 'article enlace ficha cal');
assert(relatedHtml.indexOf('https://www.s-35.com.mx/laboratorio/articulos/cal-en-estucos') !== -1, 'article canonical');
assert(relatedHtml.indexOf('pillar-articulos.webp') !== -1, 'article fallback portada');
assert(relatedHtml.indexOf('wa.me/526671681538') !== -1, 'article whatsapp');
assert(relatedHtml.indexOf('/laboratorio/img/og-laboratorio.jpg') !== -1, 'article og default');
assert(relatedHtml.indexOf('class="bl-article-head"') !== -1, 'article encabezado');
assert(relatedHtml.indexOf('id="blogNewsletter"') !== -1, 'article newsletter');
assert(relatedMaterialsForPost({ title: 'Cal hidratada', tags: ['cal'], slug: 'cal-hidratada' }).some(function (m) {
  return m.slug === 'cal';
}), 'match cal');

const holoHtml = normalizeIncoming({
  article: {
    title: 'Holo HTML',
    contentHtml: '<p>Aplicación de <strong>Basecoat</strong></p>',
    featuredImage: 'https://www.s-35.com.mx/Assets/Logotipo_Principal.png',
  },
});
eq(holoHtml.title, 'Holo HTML', 'holo article.title');
assert(holoHtml.contentHtml.indexOf('Basecoat') !== -1, 'holo contentHtml');
eq(holoHtml.coverImage, 'https://www.s-35.com.mx/Assets/Logotipo_Principal.png', 'holo featuredImage');

const holoMd = normalizeIncoming({
  article: {
    title: 'Holo Markdown',
    contentMarkdown: '## Superficie\n\nSolo markdown.',
  },
});
eq(holoMd.title, 'Holo Markdown', 'holo md title');
assert(holoMd.contentHtml.indexOf('<h3>Superficie</h3>') !== -1, 'holo contentMarkdown');

assert(isTestPayload({ test: true }), 'test raíz');
assert(isTestPayload({ article: { test: true } }), 'test anidado');
assert(!isTestPayload({ title: 'x' }), 'no test');

const existing = {
  slug: 'nota-existente',
  title: 'Título original',
  contentHtml: '<p>contenido que debe quedarse</p>',
  excerpt: 'resumen',
  status: 'published',
  coverImage: 'https://example.com/a.jpg',
  tags: ['Estucos'],
  author: 'Productos S-35',
};
const patched = mergePostUpdate(existing, { slug: 'nota-existente', status: 'draft' });
eq(patched.merged.contentHtml, '<p>contenido que debe quedarse</p>', 'PATCH no borra contenido');
eq(patched.merged.title, 'Título original', 'PATCH conserva título');
eq(patched.merged.status, 'draft', 'PATCH cambia status');
eq(mergePostUpdate(existing, { slug: 'nota-existente', status: 'weird' }).merged.status, 'published', 'status desconocido no publica');

function xssHas(html, needle) {
  return String(html || '').toLowerCase().indexOf(needle) !== -1;
}
const xssVectors = [
  '<img src=x/onerror=alert(3)>',
  '<svg/onload=alert(1)>',
  '<a href="javas&#99;ript:alert(1)">x</a>',
  '<a href="java\tscript:alert(1)">x</a>',
  '<a href="vbscript:msgbox(1)">x</a>',
  '<p>ok</p><script>alert(1)</script>',
];
xssVectors.forEach(function (v, i) {
  const clean = sanitizeHtml(v);
  assert(!xssHas(clean, 'onerror'), 'xss onerror ' + i);
  assert(!xssHas(clean, 'onload'), 'xss onload ' + i);
  assert(!xssHas(clean, '<svg'), 'xss svg ' + i);
  assert(!xssHas(clean, 'javascript:'), 'xss javascript ' + i);
  assert(!xssHas(clean, 'vbscript:'), 'xss vbscript ' + i);
  assert(!xssHas(clean, '<script'), 'xss script ' + i);
  assert(!/alert\s*\(/i.test(clean), 'xss alert ' + i);
});
assert(sanitizeHtml('<p>ok</p>').indexOf('<p>ok</p>') !== -1, 'sanitize conserva p');

process.env.BLOG_WEBHOOK_SECRET = 'test-secret-blog-s35';
const webhook = require('../api/blog/webhook');
function mockRes() {
  return {
    statusCode: 0,
    body: null,
    headers: {},
    setHeader: function (k, v) { this.headers[k] = v; },
    status: function (c) { this.statusCode = c; return this; },
    json: function (b) { this.body = b; return this; },
    end: function () {},
  };
}
function runWebhook(method, body, headers) {
  const res = mockRes();
  const req = { method: method, body: body || {}, headers: headers || {}, query: {} };
  return Promise.resolve(webhook(req, res)).then(function () { return res; });
}

runWebhook('GET', {}, {}).then(function (res) {
  eq(res.statusCode, 405, 'GET webhook 405');
  const dumped = JSON.stringify(res.body || {});
  assert(dumped.toLowerCase().indexOf('authorization') === -1, 'GET no revela Authorization');
  assert(dumped.toLowerCase().indexOf('bearer') === -1, 'GET no revela Bearer');
  assert(dumped.toLowerCase().indexOf('webhook-secret') === -1, 'GET no revela secret header');
  return runWebhook('POST', { test: true }, { authorization: 'Bearer test-secret-blog-s35' });
}).then(function (res) {
  eq(res.statusCode, 200, 'test ping 200');
  assert(res.body && res.body.ok === true && res.body.test === true, 'test ping body');
  assert(!res.body.post && !res.body.slug, 'test ping no guarda artículo');
  return runWebhook('POST', { test: true }, {});
}).then(function (res) {
  eq(res.statusCode, 401, 'test ping exige auth');

  const vercel = fs.readFileSync(path.join(__dirname, '..', 'vercel.json'), 'utf8');
  const cfg = JSON.parse(vercel);
  function hasRewrite(src, dest) {
    return cfg.rewrites.some(function (r) { return r.source === src && r.destination === dest; });
  }
  function hasRedirect(src, dest) {
    return cfg.redirects.some(function (r) { return r.source === src && r.destination === dest && r.permanent === true; });
  }
  assert(hasRewrite('/laboratorio', '/api/blog/hub'), 'rewrite hub');
  assert(hasRewrite('/laboratorio/articulos', '/api/blog'), 'rewrite articulos');
  assert(hasRewrite('/laboratorio/articulos/:slug', '/api/blog/article?slug=:slug'), 'rewrite slug');
  assert(hasRewrite('/laboratorio/articulos/rss.xml', '/api/blog/rss'), 'rewrite rss');
  assert(hasRewrite('/laboratorio/articulos/sitemap.xml', '/api/blog/sitemap'), 'rewrite sitemap articulos');
  assert(hasRedirect('/blog', '/laboratorio/articulos'), '301 blog');
  assert(hasRedirect('/blog/:slug', '/laboratorio/articulos/:slug'), '301 blog slug');
  assert(hasRedirect('/blog/rss.xml', '/laboratorio/articulos/rss.xml'), '301 rss');
  assert(hasRedirect('/blog/sitemap.xml', '/laboratorio/articulos/sitemap.xml'), '301 sitemap');
  assert(hasRedirect('/materialab', '/laboratorio'), '301 materialab hub');
  assert(!cfg.redirects.some(function (r) { return r.source === '/laboratorio'; }), 'laboratorio no redirige a materials');

  const labDir = path.join(__dirname, '..', 'public', 'materialab');
  function walk(dir, acc) {
    fs.readdirSync(dir).forEach(function (name) {
      const full = path.join(dir, name);
      if (fs.statSync(full).isDirectory()) walk(full, acc);
      else if (name.endsWith('.html')) acc.push(full);
    });
    return acc;
  }
  const pages = walk(labDir, []);
  assert(pages.length >= 38, '38 páginas laboratorio');
  pages.forEach(function (file) {
    const html = fs.readFileSync(file, 'utf8');
    assert(html.indexOf('s35web.vercel.app') === -1, 'sin vercel.app ' + path.basename(file));
    if (html.indexOf('rel="canonical"') !== -1) {
      assert(html.indexOf('https://www.s-35.com.mx/laboratorio') !== -1, 'canonical s-35 ' + path.basename(file));
    }
  });
  const cal = fs.readFileSync(path.join(labDir, 'materials', 'cal.html'), 'utf8');
  assert(cal.indexOf('Artículos relacionados') !== -1, 'ficha cal artículos relacionados');
  assert(cal.indexOf('/laboratorio/articulos') !== -1, 'ficha cal enlace articulos');
  assert(cal.indexOf('twitter:card') !== -1, 'ficha twitter');
  assert(cal.indexOf('BreadcrumbList') !== -1, 'ficha breadcrumbs');
  const robots = fs.readFileSync(path.join(__dirname, '..', 'public', 'robots.txt'), 'utf8');
  assert(robots.indexOf('/laboratorio/articulos/sitemap.xml') !== -1, 'robots sitemap articulos');
  const sitemap = fs.readFileSync(path.join(__dirname, '..', 'public', 'sitemap.xml'), 'utf8');
  assert(sitemap.indexOf('https://www.s-35.com.mx/laboratorio</loc>') !== -1, 'sitemap hub');
  assert(sitemap.indexOf('/laboratorio/articulos') !== -1, 'sitemap articulos');

  const imgDir = path.join(__dirname, '..', 'public', 'materialab', 'img');
  ['hero-laboratorio.webp', 'pillar-articulos.webp', 'pillar-materiales.webp', 'pillar-metodologia.webp', 'og-laboratorio.jpg'].forEach(function (name) {
    assert(fs.existsSync(path.join(imgDir, name)), 'imagen ' + name);
  });

  console.log('OK blog unit tests');
}).catch(function (err) {
  console.error('FAIL webhook async', err);
  process.exit(1);
});

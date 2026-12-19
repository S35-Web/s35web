'use strict';

const crypto = require('crypto');
const sanitizeHtmlLib = require('sanitize-html');

const SITE_ORIGIN = process.env.SITE_ORIGIN || 'https://www.s-35.com.mx';
const ARTICLE_PATH = '/laboratorio/articulos';
const WHATSAPP = '526671681538';
const COLLECTION = 'blog_posts';

function articleUrl(slug) {
  const origin = SITE_ORIGIN.replace(/\/$/, '');
  return origin + ARTICLE_PATH + (slug ? '/' + slug : '');
}
const WORDS_PER_MINUTE = 200;

let indexesReady = false;

function pick(obj, keys, fallback) {
  if (!obj || typeof obj !== 'object') return fallback;
  for (let i = 0; i < keys.length; i++) {
    const v = obj[keys[i]];
    if (v != null && v !== '') return v;
  }
  return fallback;
}

function slugify(input) {
  const s = String(input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96);
  return s || 'articulo';
}

function escapeHtml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeAttr(s) {
  return escapeHtml(s).replace(/'/g, '&#39;');
}

function stripTags(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

const SANITIZE_OPTIONS = {
  allowedTags: sanitizeHtmlLib.defaults.allowedTags.concat([
    'img', 'h1', 'h2', 'figure', 'figcaption', 'picture', 'source',
  ]),
  allowedAttributes: {
    a: ['href', 'name', 'target', 'rel'],
    img: ['src', 'srcset', 'alt', 'title', 'width', 'height', 'loading', 'decoding'],
    source: ['srcset', 'type', 'sizes'],
    td: ['colspan', 'rowspan'],
    th: ['colspan', 'rowspan'],
    '*': ['class'],
  },
  allowedSchemes: ['http', 'https', 'mailto'],
  allowedSchemesByTag: {
    img: ['http', 'https'],
    a: ['http', 'https', 'mailto'],
  },
  allowProtocolRelative: false,
  exclusiveFilter: function (frame) {
    return frame.tag === 'img' && !frame.attribs.src;
  },
  transformTags: {
    a: sanitizeHtmlLib.simpleTransform('a', { rel: 'noopener' }),
    img: function (tagName, attribs) {
      const src = String(attribs.src || '').trim();
      const safe = /^(https?:\/\/|\/)[^/]/i.test(src) || /^https?:\/\//i.test(src);
      if (!safe || /onerror|onload|javascript:|vbscript:/i.test(src)) {
        const next = Object.assign({}, attribs);
        delete next.src;
        return { tagName: tagName, attribs: next };
      }
      return { tagName: tagName, attribs: attribs };
    },
  },
};

function sanitizeHtml(html) {
  return sanitizeHtmlLib(String(html || ''), SANITIZE_OPTIONS);
}

function markdownToHtml(md) {
  const src = String(md || '').replace(/\r\n/g, '\n');
  const lines = src.split('\n');
  const out = [];
  let inList = null;
  let inCode = false;
  let codeBuf = [];

  function closeList() {
    if (inList) {
      out.push(inList === 'ol' ? '</ol>' : '</ul>');
      inList = null;
    }
  }

  function inline(text) {
    let s = escapeHtml(text);
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/__([^_]+)__/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
    s = s.replace(/!\[([^\]]*)\]\((https?:\/\/[^)\s]+|\/[^)\s]*)\)/g, '<img src="$2" alt="$1">');
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+|\/[^)\s]*)\)/g, '<a href="$2" rel="noopener">$1</a>');
    return s;
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.trim().indexOf('```') === 0) {
      if (inCode) {
        out.push('<pre><code>' + escapeHtml(codeBuf.join('\n')) + '</code></pre>');
        codeBuf = [];
        inCode = false;
      } else {
        closeList();
        inCode = true;
      }
      continue;
    }
    if (inCode) {
      codeBuf.push(line);
      continue;
    }

    const h = line.match(/^(#{1,4})\s+(.+)$/);
    if (h) {
      closeList();
      const tag = 'h' + (h[1].length + 1);
      out.push('<' + tag + '>' + inline(h[2]) + '</' + tag + '>');
      continue;
    }
    if (/^>\s?/.test(line)) {
      closeList();
      out.push('<blockquote><p>' + inline(line.replace(/^>\s?/, '')) + '</p></blockquote>');
      continue;
    }
    if (/^(\s*[-*•]\s+)/.test(line)) {
      if (inList !== 'ul') {
        closeList();
        out.push('<ul>');
        inList = 'ul';
      }
      out.push('<li>' + inline(line.replace(/^\s*[-*•]\s+/, '')) + '</li>');
      continue;
    }
    if (/^\s*\d+\.\s+/.test(line)) {
      if (inList !== 'ol') {
        closeList();
        out.push('<ol>');
        inList = 'ol';
      }
      out.push('<li>' + inline(line.replace(/^\s*\d+\.\s+/, '')) + '</li>');
      continue;
    }
    if (/^\s*$/.test(line)) {
      closeList();
      continue;
    }
    closeList();
    out.push('<p>' + inline(line) + '</p>');
  }
  closeList();
  if (inCode) {
    out.push('<pre><code>' + escapeHtml(codeBuf.join('\n')) + '</code></pre>');
  }
  return out.join('\n');
}

function looksLikeHtml(s) {
  return /<\/?[a-z][\s\S]*>/i.test(String(s || ''));
}

function readingMinutes(html) {
  const words = stripTags(html).split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE) || 1);
}

function excerptFrom(html, fallback) {
  if (fallback) return String(fallback).trim().slice(0, 320);
  const text = stripTags(html);
  if (text.length <= 220) return text;
  return text.slice(0, 217).replace(/\s+\S*$/, '') + '…';
}

function toTagList(value) {
  if (Array.isArray(value)) {
    return value
      .map(function (t) { return String(t || '').trim(); })
      .filter(Boolean)
      .slice(0, 16);
  }
  if (typeof value === 'string' && value.trim()) {
    return value.split(/[,|;]/).map(function (t) { return t.trim(); }).filter(Boolean).slice(0, 16);
  }
  return [];
}

function normalizeStatus(value) {
  if (value == null || value === '') return undefined;
  const v = String(value).toLowerCase().trim();
  if (['draft', 'borrador', 'unpublished', 'unpublish', 'private'].indexOf(v) !== -1) return 'draft';
  if (['deleted', 'delete', 'archived', 'archive'].indexOf(v) !== -1) return 'archived';
  if (['published', 'publish', 'live', 'public', 'publico', 'público'].indexOf(v) !== -1) return 'published';
  return null;
}

function parseDate(value) {
  if (!value) return null;
  if (value instanceof Date && !isNaN(value.getTime())) return value;
  const d = new Date(value);
  return isNaN(d.getTime()) ? null : d;
}

function unwrapPayload(body) {
  if (!body || typeof body !== 'object') return {};
  const nested = body.article || body.data || body.post || body.payload;
  if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
    return Object.assign({}, body, nested);
  }
  return body;
}

function isTestPayload(body) {
  if (!body || typeof body !== 'object') return false;
  if (body.test === true || body.test === 'true') return true;
  const nested = body.article || body.data || body.post || body.payload;
  return !!(nested && typeof nested === 'object' && (nested.test === true || nested.test === 'true'));
}

function firstPresent(obj, keys) {
  if (!obj || typeof obj !== 'object') return undefined;
  for (let i = 0; i < keys.length; i++) {
    if (!Object.prototype.hasOwnProperty.call(obj, keys[i])) continue;
    const v = obj[keys[i]];
    if (v != null && v !== '') return v;
  }
  return undefined;
}

function parseBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string' && req.body.trim()) {
    try { return JSON.parse(req.body); } catch (_) { return {}; }
  }
  return {};
}

function headerValue(req, name) {
  const raw = req && req.headers ? req.headers[name] : '';
  if (Array.isArray(raw)) return String(raw[0] || '');
  return raw == null ? '' : String(raw);
}

function webhookAuthorized(req) {
  const expected = String(process.env.BLOG_WEBHOOK_SECRET || '').trim();
  if (!expected) return false;
  const auth = headerValue(req, 'authorization');
  const bearer = auth.toLowerCase().indexOf('bearer ') === 0 ? auth.slice(7).trim() : '';
  const headerSecret = headerValue(req, 'x-blog-webhook-secret').trim();
  const got = bearer || headerSecret;
  if (!got) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(got);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function whatsappUrl(title) {
  const msg = 'Hola, leí el artículo «' + (title || 'Blog S-35') +
    '» en el blog de Productos S-35 y me gustaría información de producto o una cotización.';
  return 'https://wa.me/' + WHATSAPP + '?text=' + encodeURIComponent(msg);
}

function publicPost(doc) {
  if (!doc) return null;
  const publishedAt = doc.publishedAt instanceof Date ? doc.publishedAt.toISOString() : doc.publishedAt;
  const updatedAt = doc.updatedAt instanceof Date ? doc.updatedAt.toISOString() : doc.updatedAt;
  return {
    slug: doc.slug,
    title: doc.title,
    excerpt: doc.excerpt || '',
    contentHtml: doc.contentHtml || '',
    coverImage: doc.coverImage || '',
    metaTitle: doc.metaTitle || doc.title,
    metaDescription: doc.metaDescription || doc.excerpt || '',
    tags: Array.isArray(doc.tags) ? doc.tags : [],
    category: doc.category || '',
    status: doc.status,
    publishedAt: publishedAt || null,
    updatedAt: updatedAt || null,
    readingMinutes: doc.readingMinutes || readingMinutes(doc.contentHtml),
    author: doc.author || 'Productos S-35',
    url: articleUrl(doc.slug),
  };
}

function listCard(doc) {
  const p = publicPost(doc);
  if (!p) return null;
  return {
    slug: p.slug,
    title: p.title,
    excerpt: p.excerpt,
    coverImage: p.coverImage,
    tags: p.tags,
    category: p.category,
    publishedAt: p.publishedAt,
    readingMinutes: p.readingMinutes,
  };
}

const HTML_KEYS = ['contentHtml', 'html', 'content_html', 'body_html'];
const MD_KEYS = ['contentMarkdown', 'markdown', 'md', 'content_markdown'];
const BODY_KEYS = ['content', 'body', 'article_html', 'text'];
const COVER_KEYS = [
  'featuredImage', 'cover_image', 'coverImage', 'image', 'cover',
  'og_image', 'featured_image', 'hero_image',
];

function normalizeIncoming(raw) {
  const src = unwrapPayload(raw);
  const provided = {};
  const titleRaw = firstPresent(src, ['title', 'name', 'headline']);
  const title = titleRaw != null ? String(titleRaw).trim() : '';
  if (title) provided.title = true;

  const givenSlug = firstPresent(src, ['slug', 'url_slug', 'permalink']);
  const slug = slugify(givenSlug || title);
  if (givenSlug || title) provided.slug = true;

  const htmlRaw = firstPresent(src, HTML_KEYS);
  const markdown = firstPresent(src, MD_KEYS);
  const contentRaw = firstPresent(src, BODY_KEYS);
  let contentHtml = '';
  let contentMarkdown = '';
  if (htmlRaw != null) {
    provided.contentHtml = true;
    contentHtml = sanitizeHtml(htmlRaw);
  } else if (markdown != null) {
    provided.contentHtml = true;
    provided.contentMarkdown = true;
    contentMarkdown = String(markdown);
    contentHtml = sanitizeHtml(markdownToHtml(contentMarkdown));
  } else if (contentRaw != null) {
    provided.contentHtml = true;
    if (looksLikeHtml(contentRaw)) contentHtml = sanitizeHtml(contentRaw);
    else {
      provided.contentMarkdown = true;
      contentMarkdown = String(contentRaw);
      contentHtml = sanitizeHtml(markdownToHtml(contentMarkdown));
    }
  }

  const excerptRaw = firstPresent(src, ['excerpt', 'summary', 'description', 'dek']);
  const excerpt = excerptFrom(contentHtml, excerptRaw != null ? excerptRaw : '');
  if (excerptRaw != null) provided.excerpt = true;

  const coverRaw = firstPresent(src, COVER_KEYS);
  const coverImage = coverRaw != null ? String(coverRaw).trim() : '';
  if (coverRaw != null) provided.coverImage = true;

  const tagsRaw = firstPresent(src, ['tags', 'keywords']);
  const tags = tagsRaw != null ? toTagList(tagsRaw) : [];
  if (tagsRaw != null) provided.tags = true;

  const categoryRaw = firstPresent(src, ['category', 'categoria', 'section', 'topic']);
  let category = categoryRaw != null ? String(categoryRaw).trim() : '';
  if (categoryRaw != null) provided.category = true;
  else if (tags.length) category = tags[0];

  const statusRaw = firstPresent(src, ['status', 'state', 'visibility']);
  const status = normalizeStatus(statusRaw);
  if (statusRaw != null) provided.status = true;

  const publishedRaw = firstPresent(src, ['published_at', 'publishedAt', 'date', 'publish_date']);
  const publishedAt = parseDate(publishedRaw);
  if (publishedRaw != null) provided.publishedAt = true;

  const authorRaw = firstPresent(src, ['author', 'author_name']);
  const author = authorRaw != null ? (String(authorRaw).trim() || 'Productos S-35') : 'Productos S-35';
  if (authorRaw != null) provided.author = true;

  const metaTitleRaw = firstPresent(src, ['meta_title', 'seo_title', 'metaTitle']);
  const metaTitle = (metaTitleRaw != null ? String(metaTitleRaw).trim() : '') || title;
  if (metaTitleRaw != null) provided.metaTitle = true;

  const metaDescRaw = firstPresent(src, ['meta_description', 'seo_description', 'metaDescription']);
  const metaDescription = (metaDescRaw != null ? String(metaDescRaw).trim() : excerpt).slice(0, 320);
  if (metaDescRaw != null) provided.metaDescription = true;

  return {
    title,
    slug,
    contentHtml,
    contentMarkdown,
    excerpt,
    coverImage,
    tags,
    category,
    status,
    publishedAt,
    author,
    metaTitle,
    metaDescription,
    readingMinutes: readingMinutes(contentHtml),
    provided,
  };
}

function mergePostUpdate(existing, incoming) {
  const data = normalizeIncoming(incoming);
  const p = data.provided || {};
  const base = existing ? Object.assign({}, existing) : {};
  if (p.title) base.title = data.title;
  if (p.slug) base.slug = data.slug;
  else if (!base.slug && data.slug && data.slug !== 'articulo') base.slug = data.slug;
  if (p.contentHtml) base.contentHtml = data.contentHtml;
  if (p.contentMarkdown) base.contentMarkdown = data.contentMarkdown;
  if (p.excerpt) base.excerpt = data.excerpt;
  else if (p.contentHtml) base.excerpt = data.excerpt;
  if (p.coverImage) base.coverImage = data.coverImage;
  if (p.tags) base.tags = data.tags;
  if (p.category) base.category = data.category;
  if (p.status && data.status) base.status = data.status;
  if (p.publishedAt) base.publishedAt = data.publishedAt;
  if (p.author) base.author = data.author;
  if (p.metaTitle) base.metaTitle = data.metaTitle;
  if (p.metaDescription) base.metaDescription = data.metaDescription;
  if (!base.title && data.title) base.title = data.title;
  if (!base.author) base.author = data.author || 'Productos S-35';
  if (!base.status) base.status = data.status || 'published';
  if (p.contentHtml || !base.readingMinutes) {
    base.readingMinutes = readingMinutes(base.contentHtml || '');
  }
  if (!base.excerpt) base.excerpt = excerptFrom(base.contentHtml || '', '');
  if (!base.metaTitle) base.metaTitle = base.title;
  if (!base.metaDescription) base.metaDescription = base.excerpt;
  return { data: data, merged: base };
}

async function postsCol() {
  const { getDb } = require('./mongo');
  const db = await getDb();
  const col = db.collection(COLLECTION);
  if (!indexesReady) {
    await col.createIndex({ slug: 1 }, { unique: true });
    await col.createIndex({ status: 1, publishedAt: -1 });
    indexesReady = true;
  }
  return col;
}

async function upsertPost(incoming, opts) {
  const partial = !!(opts && opts.partial);
  const parsed = normalizeIncoming(incoming);
  const col = await postsCol();
  const now = new Date();
  const slug = parsed.slug && parsed.slug !== 'articulo' ? parsed.slug : '';
  if (!slug) {
    const err = new Error('Falta el título o el slug');
    err.statusCode = 400;
    throw err;
  }
  const existing = await col.findOne({ slug: slug });
  if (partial && !existing) {
    const err = new Error('Artículo no encontrado');
    err.statusCode = 404;
    throw err;
  }
  if (parsed.provided.status && parsed.status == null) {
    const err = new Error('Estado no válido');
    err.statusCode = 400;
    throw err;
  }

  const { merged } = mergePostUpdate(existing, incoming);
  if (!merged.title) {
    const err = new Error('Falta el título');
    err.statusCode = 400;
    throw err;
  }
  const nextStatus = merged.status || 'published';
  if (nextStatus === 'published' && !merged.contentHtml) {
    const err = new Error('Falta el contenido');
    err.statusCode = 400;
    throw err;
  }

  const publishedAt = merged.publishedAt ||
    (nextStatus === 'published' ? (existing && existing.publishedAt) || now : existing && existing.publishedAt || null);

  const $set = {
    title: merged.title,
    slug: slug,
    excerpt: merged.excerpt || '',
    contentHtml: merged.contentHtml || '',
    coverImage: merged.coverImage || '',
    tags: Array.isArray(merged.tags) ? merged.tags : [],
    category: merged.category || '',
    status: nextStatus,
    publishedAt: publishedAt,
    updatedAt: now,
    author: merged.author || 'Productos S-35',
    metaTitle: merged.metaTitle || merged.title,
    metaDescription: merged.metaDescription || merged.excerpt || '',
    readingMinutes: merged.readingMinutes || readingMinutes(merged.contentHtml || ''),
  };
  if (merged.contentMarkdown) $set.contentMarkdown = merged.contentMarkdown;

  const result = await col.findOneAndUpdate(
    { slug: slug },
    {
      $set: $set,
      $setOnInsert: { createdAt: now },
    },
    { upsert: !partial, returnDocument: 'after' }
  );
  const doc = result && result.value ? result.value : await col.findOne({ slug: slug });
  return { doc, created: !existing };
}

async function listPublished(limit) {
  const col = await postsCol();
  const n = Math.min(Math.max(Number(limit) || 60, 1), 200);
  return col.find({ status: 'published' }).sort({ publishedAt: -1 }).limit(n).toArray();
}

async function getPublishedBySlug(slug) {
  const col = await postsCol();
  return col.findOne({ slug: slugify(slug), status: 'published' });
}

async function relatedPosts(doc, limit) {
  if (!doc) return [];
  const col = await postsCol();
  const n = limit || 3;
  const tags = Array.isArray(doc.tags) ? doc.tags : [];
  const or = [];
  if (doc.category) or.push({ category: doc.category });
  if (tags.length) or.push({ tags: { $in: tags } });
  const query = {
    status: 'published',
    slug: { $ne: doc.slug },
  };
  if (or.length) query.$or = or;
  let items = await col.find(query).sort({ publishedAt: -1 }).limit(n).toArray();
  if (items.length < n) {
    const extra = await col.find({
      status: 'published',
      slug: { $nin: [doc.slug].concat(items.map(function (p) { return p.slug; })) },
    }).sort({ publishedAt: -1 }).limit(n - items.length).toArray();
    items = items.concat(extra);
  }
  return items;
}

function xmlEscape(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildRss(posts) {
  const origin = SITE_ORIGIN.replace(/\/$/, '');
  const items = (posts || []).map(function (p) {
    const url = origin + ARTICLE_PATH + '/' + p.slug;
    const date = p.publishedAt ? new Date(p.publishedAt).toUTCString() : new Date().toUTCString();
    const desc = xmlEscape(p.excerpt || stripTags(p.contentHtml).slice(0, 280));
    const enclosure = p.coverImage
      ? '<enclosure url="' + xmlEscape(p.coverImage) + '" type="image/jpeg" />'
      : '';
    return '    <item>\n' +
      '      <title>' + xmlEscape(p.title) + '</title>\n' +
      '      <link>' + xmlEscape(url) + '</link>\n' +
      '      <guid isPermaLink="true">' + xmlEscape(url) + '</guid>\n' +
      '      <pubDate>' + date + '</pubDate>\n' +
      '      <description>' + desc + '</description>\n' +
      enclosure +
      '    </item>';
  }).join('\n');

  return '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n' +
    '  <channel>\n' +
    '    <title>Artículos · Laboratorio S-35</title>\n' +
    '    <link>' + origin + ARTICLE_PATH + '</link>\n' +
    '    <description>Artículos, noticias y avances de Laboratorio S-35: materiales, aplicación y caracterización.</description>\n' +
    '    <language>es-mx</language>\n' +
    '    <atom:link href="' + origin + ARTICLE_PATH + '/rss.xml" rel="self" type="application/rss+xml"/>\n' +
    items + '\n' +
    '  </channel>\n' +
    '</rss>\n';
}

function sitemapImage(loc, title) {
  if (!loc) return '';
  return '    <image:image>\n      <image:loc>' + xmlEscape(loc) + '</image:loc>\n' +
    (title ? '      <image:title>' + xmlEscape(title) + '</image:title>\n' : '') +
    '    </image:image>\n';
}

function buildBlogSitemap(posts) {
  const origin = SITE_ORIGIN.replace(/\/$/, '');
  const today = new Date().toISOString().slice(0, 10);
  const ogImg = origin + '/laboratorio/img/og-laboratorio.jpg';
  let urls = '  <url>\n    <loc>' + origin + ARTICLE_PATH + '</loc>\n    <lastmod>' + today +
    '</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>0.8</priority>\n' +
    sitemapImage(ogImg, 'Laboratorio S-35') +
    '  </url>\n';
  (posts || []).forEach(function (p) {
    const last = p.updatedAt || p.publishedAt;
    const lastmod = last ? new Date(last).toISOString().slice(0, 10) : today;
    const img = p.coverImage || ogImg;
    urls += '  <url>\n    <loc>' + origin + ARTICLE_PATH + '/' + xmlEscape(p.slug) + '</loc>\n    <lastmod>' +
      lastmod + '</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.7</priority>\n' +
      sitemapImage(img, p.title) +
      '  </url>\n';
  });
  return '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n' +
    urls + '</urlset>\n';
}

function formatDateEs(value) {
  if (!value) return '';
  const d = value instanceof Date ? value : new Date(value);
  if (isNaN(d.getTime())) return '';
  try {
    return new Intl.DateTimeFormat('es-MX', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'America/Mazatlan',
    }).format(d);
  } catch (_) {
    return d.toISOString().slice(0, 10);
  }
}

module.exports = {
  SITE_ORIGIN,
  ARTICLE_PATH,
  articleUrl,
  WHATSAPP,
  slugify,
  escapeHtml,
  escapeAttr,
  stripTags,
  sanitizeHtml,
  markdownToHtml,
  readingMinutes,
  excerptFrom,
  toTagList,
  normalizeStatus,
  unwrapPayload,
  isTestPayload,
  parseBody,
  webhookAuthorized,
  whatsappUrl,
  publicPost,
  listCard,
  normalizeIncoming,
  mergePostUpdate,
  postsCol,
  upsertPost,
  listPublished,
  getPublishedBySlug,
  relatedPosts,
  xmlEscape,
  buildRss,
  buildBlogSitemap,
  formatDateEs,
};

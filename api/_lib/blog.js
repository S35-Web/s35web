'use strict';

const crypto = require('crypto');

const SITE_ORIGIN = process.env.SITE_ORIGIN || 'https://www.s-35.com.mx';
const WHATSAPP = '526671681538';
const COLLECTION = 'blog_posts';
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

function sanitizeHtml(html) {
  let s = String(html || '');
  s = s.replace(/<(script|style|iframe|object|embed|link|meta|base|form|svg|math)(\s[^>]*)?>[\s\S]*?<\/\1>/gi, '');
  s = s.replace(/<\/?(script|style|iframe|object|embed|link|meta|base|form|svg|math)(\s[^>]*)?\/?>/gi, '');
  s = s.replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  s = s.replace(/\s(href|src|xlink:href|action)\s*=\s*(['"]?)\s*javascript:/gi, ' $1=$2');
  s = s.replace(/srcdoc\s*=/gi, 'data-blocked=');
  s = s.replace(/javascript:/gi, '');
  s = s.replace(/data:text\/html/gi, '');
  return s;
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
  const v = String(value == null ? 'published' : value).toLowerCase().trim();
  if (['draft', 'borrador', 'unpublished', 'unpublish', 'private'].indexOf(v) !== -1) return 'draft';
  if (['deleted', 'delete', 'archived', 'archive'].indexOf(v) !== -1) return 'archived';
  if (['published', 'publish', 'live', 'public', 'publico', 'público'].indexOf(v) !== -1) return 'published';
  return 'published';
}

function parseDate(value) {
  if (!value) return null;
  if (value instanceof Date && !isNaN(value.getTime())) return value;
  const d = new Date(value);
  return isNaN(d.getTime()) ? null : d;
}

function unwrapPayload(body) {
  if (!body || typeof body !== 'object') return {};
  const nested = body.data || body.post || body.article || body.payload;
  if (nested && typeof nested === 'object' && (nested.title || nested.content || nested.html || nested.markdown || nested.slug)) {
    return nested;
  }
  return body;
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

function normalizeIncoming(raw) {
  const src = unwrapPayload(raw);
  const title = String(pick(src, ['title', 'name', 'headline'], '')).trim();
  const givenSlug = pick(src, ['slug', 'url_slug', 'permalink'], '');
  const slug = slugify(givenSlug || title);
  const markdown = pick(src, ['markdown', 'md', 'content_markdown'], '');
  const htmlRaw = pick(src, ['html', 'content_html', 'body_html'], '');
  const contentRaw = pick(src, ['content', 'body', 'article_html', 'text'], '');
  let contentHtml = '';
  let contentMarkdown = '';
  if (htmlRaw) {
    contentHtml = sanitizeHtml(htmlRaw);
  } else if (markdown) {
    contentMarkdown = String(markdown);
    contentHtml = sanitizeHtml(markdownToHtml(contentMarkdown));
  } else if (contentRaw) {
    if (looksLikeHtml(contentRaw)) contentHtml = sanitizeHtml(contentRaw);
    else {
      contentMarkdown = String(contentRaw);
      contentHtml = sanitizeHtml(markdownToHtml(contentMarkdown));
    }
  }
  const excerpt = excerptFrom(contentHtml, pick(src, ['excerpt', 'summary', 'description', 'dek'], ''));
  const coverImage = String(pick(src, ['cover_image', 'coverImage', 'image', 'cover', 'og_image', 'featured_image', 'hero_image'], '') || '').trim();
  const tags = toTagList(pick(src, ['tags', 'keywords'], []));
  let category = String(pick(src, ['category', 'categoria', 'section', 'topic'], '') || '').trim();
  if (!category && tags.length) category = tags[0];
  const status = normalizeStatus(pick(src, ['status', 'state', 'visibility'], 'published'));
  const publishedAt = parseDate(pick(src, ['published_at', 'publishedAt', 'date', 'publish_date'], null));
  const author = String(pick(src, ['author', 'author_name'], 'Productos S-35')).trim() || 'Productos S-35';
  const metaTitle = String(pick(src, ['meta_title', 'seo_title', 'metaTitle'], title)).trim() || title;
  const metaDescription = String(pick(src, ['meta_description', 'seo_description', 'metaDescription'], excerpt)).trim().slice(0, 320);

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
  };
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

async function upsertPost(incoming) {
  const data = normalizeIncoming(incoming);
  if (!data.title) {
    const err = new Error('Falta el título');
    err.statusCode = 400;
    throw err;
  }
  if (!data.contentHtml && data.status === 'published') {
    const err = new Error('Falta el contenido');
    err.statusCode = 400;
    throw err;
  }
  const col = await postsCol();
  const now = new Date();
  const existing = await col.findOne({ slug: data.slug });
  const publishedAt = data.publishedAt ||
    (data.status === 'published' ? (existing && existing.publishedAt) || now : existing && existing.publishedAt || null);

  const $set = {
    title: data.title,
    slug: data.slug,
    excerpt: data.excerpt,
    contentHtml: data.contentHtml,
    coverImage: data.coverImage,
    tags: data.tags,
    category: data.category,
    status: data.status,
    publishedAt: publishedAt,
    updatedAt: now,
    author: data.author,
    metaTitle: data.metaTitle,
    metaDescription: data.metaDescription,
    readingMinutes: data.readingMinutes,
  };
  if (data.contentMarkdown) $set.contentMarkdown = data.contentMarkdown;

  const result = await col.findOneAndUpdate(
    { slug: data.slug },
    {
      $set: $set,
      $setOnInsert: { createdAt: now },
    },
    { upsert: true, returnDocument: 'after' }
  );
  const doc = result && result.value ? result.value : await col.findOne({ slug: data.slug });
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
    const url = origin + '/blog/' + p.slug;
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
    '    <title>Blog · Productos S-35</title>\n' +
    '    <link>' + origin + '/blog</link>\n' +
    '    <description>Artículos técnicos y de aplicación sobre materiales S-35: adhesivos, microconcretos, basecoats, estucos y selladores.</description>\n' +
    '    <language>es-mx</language>\n' +
    '    <atom:link href="' + origin + '/blog/rss.xml" rel="self" type="application/rss+xml"/>\n' +
    items + '\n' +
    '  </channel>\n' +
    '</rss>\n';
}

function buildBlogSitemap(posts) {
  const origin = SITE_ORIGIN.replace(/\/$/, '');
  const today = new Date().toISOString().slice(0, 10);
  let urls = '  <url>\n    <loc>' + origin + '/blog</loc>\n    <lastmod>' + today +
    '</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>0.8</priority>\n  </url>\n';
  (posts || []).forEach(function (p) {
    const last = p.updatedAt || p.publishedAt;
    const lastmod = last ? new Date(last).toISOString().slice(0, 10) : today;
    urls += '  <url>\n    <loc>' + origin + '/blog/' + xmlEscape(p.slug) + '</loc>\n    <lastmod>' +
      lastmod + '</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.7</priority>\n  </url>\n';
  });
  return '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls + '</urlset>\n';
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
  parseBody,
  webhookAuthorized,
  whatsappUrl,
  publicPost,
  listCard,
  normalizeIncoming,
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

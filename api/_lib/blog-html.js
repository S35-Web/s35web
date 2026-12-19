'use strict';

const {
  SITE_ORIGIN,
  escapeHtml,
  escapeAttr,
  whatsappUrl,
  formatDateEs,
  listCard,
} = require('./blog');

const ORIGIN = SITE_ORIGIN.replace(/\/$/, '');
const DEFAULT_OG = ORIGIN + '/Assets/Logotipo_Principal.png';

function s35Nav(current) {
  const blogCurrent = current === 'blog' ? ' aria-current="page"' : '';
  return '<nav class="nav">\n' +
    '  <div class="nav-container">\n' +
    '    <div class="nav-logo"><a href="/"><img src="/Assets/Logotipo Principal.png" alt="S-35 Technology" class="logo-image"></a></div>\n' +
    '    <div class="nav-menu">\n' +
    '      <a href="/productos" class="nav-link">Catálogo</a>\n' +
    '      <a href="/laboratorio/materials" class="nav-link">Laboratorio</a>\n' +
    '      <a href="/blog" class="nav-link"' + blogCurrent + '>Blog</a>\n' +
    '      <a href="/#contacto" class="nav-link contact-btn">Contacto</a>\n' +
    '    </div>\n' +
    '    <div class="nav-toggle"><span></span><span></span><span></span></div>\n' +
    '  </div>\n' +
    '  <div class="pixel-tracker" id="pixelTracker"></div>\n' +
    '</nav>';
}

function s35Footer() {
  return '<footer class="footer">\n<div class="footer-container">\n' +
    '<div class="footer-main">\n' +
    '<div class="footer-brand"><div class="footer-logo"><img src="/Assets/Logotipo Principal.png" alt="S-35 Technology" class="footer-logo-image"></div>' +
    '<p class="footer-tagline">Tecnología de construcción para el futuro</p></div>\n' +
    '<div class="footer-links">\n' +
    '<div class="footer-column"><h4 class="footer-title">Productos</h4><ul class="footer-list">' +
    '<li><a href="/productos">Catálogo</a></li>' +
    '<li><a href="/productos#estucos-premium">Estucos premium</a></li>' +
    '<li><a href="/productos#microconcretos">Microconcretos</a></li>' +
    '<li><a href="/productos#panel-system">Panel System</a></li>' +
    '</ul></div>\n' +
    '<div class="footer-column"><h4 class="footer-title">Tecnología</h4><ul class="footer-list">' +
    '<li><a href="/laboratorio/materials">Laboratorio</a></li>' +
    '<li><a href="/blog">Blog</a></li>' +
    '<li><a href="/laboratorio/methodology">Metodología</a></li></ul></div>\n' +
    '<div class="footer-column"><h4 class="footer-title">Contacto</h4><ul class="footer-list">' +
    '<li><a href="/#contacto">Formulario de contacto</a></li>' +
    '<li><a href="https://wa.me/526671681538" target="_blank" rel="noopener">WhatsApp</a></li>' +
    '</ul></div>\n</div>\n</div>\n' +
    '<div class="footer-bottom"><div class="footer-bottom-content">' +
    '<div class="footer-copyright"><p>© 2025 S-35® Tech Web Team. Todos los derechos reservados.</p></div>' +
    '<div class="footer-legal"><a href="/terminos.html">Términos</a><span class="divider">|</span>' +
    '<a href="/privacidad.html">Privacidad</a><span class="divider">|</span><a href="/cookies.html">Cookies</a></div>' +
    '</div></div>\n</div>\n</footer>';
}

function newsletterBlock() {
  return '<section class="bl-news" id="boletin" aria-labelledby="bl-news-title">' +
    '<div class="bl-news-copy">' +
    '<p class="bl-kicker">Boletín técnico</p>' +
    '<h2 id="bl-news-title">Reciba artículos de aplicación y fichas en su correo</h2>' +
    '<p>Para arquitectos, aplicadores y obras. Sin ruido comercial: criterios de uso, sistemas y materiales S-35.</p>' +
    '</div>' +
    '<form class="bl-news-form" id="blogNewsletter" novalidate>' +
    '<label class="bl-sr" for="blogEmail">Correo electrónico</label>' +
    '<input id="blogEmail" name="email" type="email" autocomplete="email" required placeholder="su@correo.com" aria-describedby="blogNewsStatus">' +
    '<button type="submit">Suscribirme</button>' +
    '<p class="bl-news-status" id="blogNewsStatus" role="status"></p>' +
    '</form></section>';
}

function cardHtml(p) {
  const href = '/blog/' + encodeURIComponent(p.slug);
  const date = formatDateEs(p.publishedAt);
  const mins = (p.readingMinutes || 1) + ' min de lectura';
  const cover = p.coverImage
    ? '<img src="' + escapeAttr(p.coverImage) + '" alt="" loading="lazy" decoding="async">'
    : '<div class="bl-card-ph" aria-hidden="true"></div>';
  const cat = p.category ? '<span class="bl-chip">' + escapeHtml(p.category) + '</span>' : '';
  return '<article class="bl-card" data-title="' + escapeAttr((p.title || '').toLowerCase()) +
    '" data-excerpt="' + escapeAttr((p.excerpt || '').toLowerCase()) +
    '" data-category="' + escapeAttr((p.category || '').toLowerCase()) +
    '" data-tags="' + escapeAttr((p.tags || []).join(',').toLowerCase()) + '">' +
    '<a class="bl-card-media" href="' + href + '">' + cover + '</a>' +
    '<div class="bl-card-body">' +
    '<p class="bl-meta">' + cat + (date ? '<time datetime="' + escapeAttr(p.publishedAt || '') + '">' + escapeHtml(date) + '</time>' : '') +
    '<span>' + escapeHtml(mins) + '</span></p>' +
    '<h3><a href="' + href + '">' + escapeHtml(p.title) + '</a></h3>' +
    (p.excerpt ? '<p class="bl-excerpt">' + escapeHtml(p.excerpt) + '</p>' : '') +
    '</div></article>';
}

function emptyState() {
  return '<div class="bl-empty">' +
    '<p class="bl-kicker">Blog</p>' +
    '<h2>Aún no hay artículos publicados</h2>' +
    '<p>Estamos preparando notas técnicas sobre adhesivos, microconcretos, estucos y sistemas de acabado. Vuelva pronto, o escríbanos por WhatsApp si necesita orientación de producto.</p>' +
    '<a class="bl-btn" href="https://wa.me/526671681538" target="_blank" rel="noopener">Escribir por WhatsApp</a>' +
    '</div>';
}

function layout(opts, body) {
  const canonical = opts.canonical;
  const title = opts.title;
  const description = opts.description;
  const og = opts.og || DEFAULT_OG;
  const ogType = opts.ogType || 'website';
  const robots = opts.robots || 'index, follow';
  const jsonLd = opts.jsonLd
    ? '<script type="application/ld+json">' +
      JSON.stringify(opts.jsonLd).replace(/</g, '\\u003c') +
      '</script>\n'
    : '';
  return '<!DOCTYPE html>\n<html lang="es-MX">\n<head>\n' +
    '<meta charset="UTF-8">\n<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">\n' +
    '<title>' + escapeHtml(title) + '</title>\n' +
    '<meta name="description" content="' + escapeAttr(description) + '">\n' +
    '<meta name="robots" content="' + escapeAttr(robots) + '">\n' +
    '<link rel="canonical" href="' + escapeAttr(canonical) + '">\n' +
    '<link rel="alternate" type="application/rss+xml" title="Blog S-35" href="' + ORIGIN + '/blog/rss.xml">\n' +
    '<meta property="og:type" content="' + escapeAttr(ogType) + '">\n' +
    '<meta property="og:locale" content="es_MX">\n' +
    '<meta property="og:site_name" content="Productos S-35">\n' +
    '<meta property="og:url" content="' + escapeAttr(canonical) + '">\n' +
    '<meta property="og:title" content="' + escapeAttr(title) + '">\n' +
    '<meta property="og:description" content="' + escapeAttr(description) + '">\n' +
    '<meta property="og:image" content="' + escapeAttr(og) + '">\n' +
    '<meta name="twitter:card" content="summary_large_image">\n' +
    '<meta name="twitter:title" content="' + escapeAttr(title) + '">\n' +
    '<meta name="twitter:description" content="' + escapeAttr(description) + '">\n' +
    '<meta name="twitter:image" content="' + escapeAttr(og) + '">\n' +
    '<meta name="theme-color" content="#000000">\n' +
    '<link rel="stylesheet" href="/styles.css">\n' +
    '<link rel="stylesheet" href="/blog.css">\n' +
    '<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600;700&family=EB+Garamond:ital,wght@0,400;0,500;1,400&display=swap" rel="stylesheet">\n' +
    '<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0/css/all.min.css">\n' +
    jsonLd +
    '</head>\n<body class="bl-page">\n' +
    s35Nav('blog') + '\n' +
    body + '\n' +
    s35Footer() + '\n' +
    '<script src="/script.js"></script>\n' +
    '<script src="/blog.js"></script>\n' +
    '</body>\n</html>\n';
}

function uniqueFilters(posts) {
  const cats = [];
  const tags = [];
  const seenC = {};
  const seenT = {};
  (posts || []).forEach(function (p) {
    if (p.category && !seenC[p.category.toLowerCase()]) {
      seenC[p.category.toLowerCase()] = true;
      cats.push(p.category);
    }
    (p.tags || []).forEach(function (t) {
      const k = t.toLowerCase();
      if (!seenT[k]) {
        seenT[k] = true;
        tags.push(t);
      }
    });
  });
  return { cats: cats.slice(0, 12), tags: tags.slice(0, 16) };
}

function renderIndex(posts) {
  const cards = (posts || []).map(listCard);
  const featured = cards[0];
  const rest = cards.slice(1);
  const filters = uniqueFilters(cards);
  const desc = 'Notas técnicas de Productos S-35: aplicación, sistemas de acabado y materiales para obra en México.';
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Blog',
    name: 'Blog · Productos S-35',
    description: desc,
    url: ORIGIN + '/blog',
    inLanguage: 'es-MX',
    publisher: {
      '@type': 'Organization',
      name: 'Productos S-35',
      logo: { '@type': 'ImageObject', url: DEFAULT_OG },
    },
  };

  let featuredHtml = '';
  if (featured) {
    const href = '/blog/' + encodeURIComponent(featured.slug);
    const date = formatDateEs(featured.publishedAt);
    const cover = featured.coverImage
      ? '<img src="' + escapeAttr(featured.coverImage) + '" alt="">'
      : '<div class="bl-card-ph bl-card-ph--lg" aria-hidden="true"></div>';
    featuredHtml = '<a class="bl-featured" href="' + href + '"' +
      ' data-title="' + escapeAttr((featured.title || '').toLowerCase()) +
      '" data-excerpt="' + escapeAttr((featured.excerpt || '').toLowerCase()) +
      '" data-category="' + escapeAttr((featured.category || '').toLowerCase()) +
      '" data-tags="' + escapeAttr((featured.tags || []).join(',').toLowerCase()) + '">' +
      '<div class="bl-featured-media">' + cover + '</div>' +
      '<div class="bl-featured-copy">' +
      '<p class="bl-kicker">Artículo reciente</p>' +
      '<h2>' + escapeHtml(featured.title) + '</h2>' +
      '<p class="bl-meta"><time datetime="' + escapeAttr(featured.publishedAt || '') + '">' + escapeHtml(date) + '</time>' +
      '<span>' + escapeHtml(String(featured.readingMinutes || 1)) + ' min de lectura</span></p>' +
      (featured.excerpt ? '<p class="bl-excerpt">' + escapeHtml(featured.excerpt) + '</p>' : '') +
      '<span class="bl-more">Leer artículo</span>' +
      '</div></a>';
  }

  const chips = ['<button type="button" class="bl-filter is-on" data-filter="all">Todos</button>']
    .concat(filters.cats.map(function (c) {
      return '<button type="button" class="bl-filter" data-filter="cat:' + escapeAttr(c.toLowerCase()) + '">' + escapeHtml(c) + '</button>';
    }))
    .concat(filters.tags.filter(function (t) {
      return !filters.cats.some(function (c) { return c.toLowerCase() === t.toLowerCase(); });
    }).map(function (t) {
      return '<button type="button" class="bl-filter" data-filter="tag:' + escapeAttr(t.toLowerCase()) + '">' + escapeHtml(t) + '</button>';
    }))
    .join('');

  const grid = rest.length
    ? '<div class="bl-grid" id="blogGrid">' + rest.map(cardHtml).join('') + '</div>'
    : (featured ? '' : emptyState());

  const toolbar = cards.length
    ? '<div class="bl-toolbar">' +
      '<div class="bl-filters" role="toolbar" aria-label="Filtrar por tema">' + chips + '</div>' +
      '<label class="bl-search"><span class="bl-sr">Buscar</span>' +
      '<input type="search" id="blogSearch" placeholder="Buscar artículos" autocomplete="off">' +
      '</label></div>'
    : '';

  const body = '<main class="bl-main">' +
    '<header class="bl-hero">' +
    '<p class="bl-kicker">Bitácora técnica</p>' +
    '<h1>Blog</h1>' +
    '<p class="bl-lead">Criterios de aplicación, sistemas y materiales para obra. Redactado para arquitectos, aplicadores y constructores en México.</p>' +
    '</header>' +
    featuredHtml +
    toolbar +
    (rest.length || !featured ? grid : '<div class="bl-grid" id="blogGrid"></div>') +
    '<p class="bl-none" id="blogNone" hidden>No hay artículos con ese criterio.</p>' +
    newsletterBlock() +
    '</main>';

  return layout({
    title: 'Blog | Productos S-35',
    description: desc,
    canonical: ORIGIN + '/blog',
    ogType: 'website',
    jsonLd: jsonLd,
  }, body);
}

function renderArticle(post, related) {
  const url = ORIGIN + '/blog/' + post.slug;
  const title = (post.metaTitle || post.title) + ' | S-35';
  const description = post.metaDescription || post.excerpt || post.title;
  const date = formatDateEs(post.publishedAt);
  const og = post.coverImage || DEFAULT_OG;
  const wa = whatsappUrl(post.title);
  const shareText = encodeURIComponent(post.title + ' — Productos S-35');
  const shareUrl = encodeURIComponent(url);
  const tags = (post.tags || []).map(function (t) {
    return '<span class="bl-chip">' + escapeHtml(t) + '</span>';
  }).join('');
  const relatedHtml = (related || []).length
    ? '<section class="bl-related"><p class="bl-kicker">También le puede interesar</p>' +
      '<div class="bl-grid bl-grid--3">' + related.map(function (r) { return cardHtml(listCard(r)); }).join('') +
      '</div></section>'
    : '';

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: post.title,
    description: description,
    image: og,
    datePublished: post.publishedAt || undefined,
    dateModified: post.updatedAt || post.publishedAt || undefined,
    inLanguage: 'es-MX',
    author: { '@type': 'Organization', name: post.author || 'Productos S-35' },
    publisher: {
      '@type': 'Organization',
      name: 'Productos S-35',
      logo: { '@type': 'ImageObject', url: DEFAULT_OG },
    },
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    keywords: (post.tags || []).join(', '),
  };

  const cover = post.coverImage
    ? '<figure class="bl-cover"><img src="' + escapeAttr(post.coverImage) + '" alt="' + escapeAttr(post.title) + '"></figure>'
    : '';

  const body = '<main class="bl-main bl-main--article">' +
    '<header class="bl-article-head">' +
    '<p class="bl-kicker"><a href="/blog">Blog</a>' + (post.category ? ' · ' + escapeHtml(post.category) : '') + '</p>' +
    '<h1>' + escapeHtml(post.title) + '</h1>' +
    '<p class="bl-meta">' +
    (date ? '<time datetime="' + escapeAttr(post.publishedAt || '') + '">' + escapeHtml(date) + '</time>' : '') +
    '<span>' + escapeHtml(String(post.readingMinutes || 1)) + ' min de lectura</span>' +
    '<span>' + escapeHtml(post.author || 'Productos S-35') + '</span>' +
    '</p>' +
    (tags ? '<p class="bl-tags">' + tags + '</p>' : '') +
    '</header>' +
    cover +
    '<article class="bl-prose">' + (post.contentHtml || '') + '</article>' +
    '<div class="bl-share" role="group" aria-label="Compartir">' +
    '<span>Compartir</span>' +
    '<a href="' + wa + '" target="_blank" rel="noopener">WhatsApp</a>' +
    '<a href="https://www.facebook.com/sharer/sharer.php?u=' + shareUrl + '" target="_blank" rel="noopener">Facebook</a>' +
    '<a href="https://twitter.com/intent/tweet?text=' + shareText + '&url=' + shareUrl + '" target="_blank" rel="noopener">X</a>' +
    '<button type="button" class="bl-copy" data-copy="' + escapeAttr(url) + '">Copiar enlace</button>' +
    '</div>' +
    '<aside class="bl-wa">' +
    '<p class="bl-kicker">Asesoría de obra</p>' +
    '<h2>¿Necesita ficha, rendimiento o cotización?</h2>' +
    '<p>Escríbanos por WhatsApp. El mensaje ya incluye el título de este artículo para que el equipo técnico sepa de qué se trata.</p>' +
    '<a class="bl-btn" href="' + escapeAttr(wa) + '" target="_blank" rel="noopener">Consultar por WhatsApp</a>' +
    '</aside>' +
    relatedHtml +
    newsletterBlock() +
    '</main>';

  return layout({
    title: title,
    description: description,
    canonical: url,
    og: og,
    ogType: 'article',
    jsonLd: jsonLd,
  }, body);
}

function renderNotFound() {
  const body = '<main class="bl-main">' +
    '<header class="bl-hero">' +
    '<p class="bl-kicker"><a href="/blog">Blog</a></p>' +
    '<h1>Artículo no encontrado</h1>' +
    '<p class="bl-lead">Ese enlace no corresponde a un artículo publicado. Revise el índice del blog o vuelva al catálogo de productos.</p>' +
    '<p><a class="bl-btn" href="/blog">Ver el blog</a></p>' +
    '</header></main>';
  return layout({
    title: 'Artículo no encontrado | Blog S-35',
    description: 'El artículo solicitado no está publicado.',
    canonical: ORIGIN + '/blog',
    robots: 'noindex, follow',
  }, body);
}

module.exports = { renderIndex, renderArticle, renderNotFound, ORIGIN };

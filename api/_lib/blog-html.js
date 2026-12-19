'use strict';

const {
  SITE_ORIGIN,
  ARTICLE_PATH,
  articleUrl,
  escapeHtml,
  escapeAttr,
  whatsappUrl,
  formatDateEs,
  listCard,
} = require('./blog');
const { relatedMaterialsForPost, categoryCards } = require('./blog-materials');

const ORIGIN = SITE_ORIGIN.replace(/\/$/, '');
const DEFAULT_OG = ORIGIN + '/Assets/Logotipo_Principal.png';
const ART = ARTICLE_PATH;

function jsonLdScripts(data) {
  const items = Array.isArray(data) ? data : data ? [data] : [];
  return items.map(function (obj) {
    return '<script type="application/ld+json">' +
      JSON.stringify(obj).replace(/</g, '\\u003c') +
      '</script>\n';
  }).join('');
}

function orgLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Productos S-35',
    url: ORIGIN,
    logo: { '@type': 'ImageObject', url: DEFAULT_OG },
  };
}

function breadcrumbLd(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map(function (it, i) {
      return {
        '@type': 'ListItem',
        position: i + 1,
        name: it.name,
        item: ORIGIN + it.path,
      };
    }),
  };
}

function crumbsHtml(items) {
  return '<nav class="ml-crumbs" aria-label="Miga de pan">' +
    items.map(function (it, i) {
      if (i === items.length - 1) {
        return '<span aria-current="page">' + escapeHtml(it.name) + '</span>';
      }
      return '<a href="' + escapeAttr(it.path) + '">' + escapeHtml(it.name) + '</a>';
    }).join(' <span aria-hidden="true">/</span> ') +
    '</nav>';
}

function navLinks(current) {
  const items = [
    ['/laboratorio', 'Laboratorio', true],
    ['/laboratorio/materials', 'Materiales', false],
    [ART, 'Artículos', false],
    ['/laboratorio/research', 'Investigación', false],
    ['/laboratorio/methodology', 'Metodología', false],
    ['/laboratorio/about', 'Acerca de', false],
  ];
  return items.map(function (it) {
    let on = false;
    if (it[2]) on = current === it[0];
    else on = current === it[0] || current.indexOf(it[0] + '/') === 0;
    const cur = on ? ' aria-current="page"' : '';
    return '<a href="' + it[0] + '"' + cur + '>' + it[1] + '</a>';
  }).join('');
}

function s35Nav() {
  return '<nav class="nav">\n' +
    '  <div class="nav-container">\n' +
    '    <div class="nav-logo"><a href="/"><img src="/Assets/Logotipo Principal.png" alt="S-35 Technology" class="logo-image"></a></div>\n' +
    '    <div class="nav-menu">\n' +
    '      <a href="/productos" class="nav-link">Catálogo</a>\n' +
    '      <a href="/laboratorio" class="nav-link" aria-current="page">Laboratorio</a>\n' +
    '      <a href="' + ART + '" class="nav-link">News</a>\n' +
    '      <a href="/#contacto" class="nav-link contact-btn">Contacto</a>\n' +
    '    </div>\n' +
    '    <div class="nav-toggle"><span></span><span></span><span></span></div>\n' +
    '  </div>\n' +
    '  <div class="pixel-tracker" id="pixelTracker"></div>\n' +
    '</nav>';
}

function mlFooter() {
  return '<footer class="ml-footer">\n' +
    '<div class="ml-grid">\n' +
    '<div class="ml-footer-brand"><strong>Laboratorio</strong>' +
    '<div>DIVISIÓN DE INVESTIGACIÓN DE MATERIALES · S-35®</div></div>\n' +
    '<nav class="ml-footer-nav">\n' +
    '<a href="/laboratorio">Laboratorio</a>\n' +
    '<a href="/laboratorio/materials">Índice de materiales</a>\n' +
    '<a href="' + ART + '">Artículos</a>\n' +
    '<a href="/laboratorio/research">Investigación</a>\n' +
    '<a href="/laboratorio/methodology">Metodología</a>\n' +
    '<a href="/laboratorio/about">Acerca de</a>\n' +
    '<a href="/">← S-35</a>\n' +
    '</nav></div></footer>';
}

function newsletterBlock() {
  return '<section class="bl-news" id="boletin" aria-labelledby="bl-news-title">' +
    '<div class="bl-news-copy">' +
    '<p class="bl-kicker">Boletín de Laboratorio</p>' +
    '<h2 id="bl-news-title">Reciba artículos, noticias y avances</h2>' +
    '<p>Notas editoriales de Laboratorio S-35. Distintas de las fichas de caracterización (MEAS, REF, OBS): aquí se publican avances, criterios de uso y noticias técnicas.</p>' +
    '</div>' +
    '<form class="bl-news-form" id="blogNewsletter" novalidate>' +
    '<label class="bl-sr" for="blogEmail">Correo electrónico</label>' +
    '<input id="blogEmail" name="email" type="email" autocomplete="email" required placeholder="su@correo.com" aria-describedby="blogNewsStatus">' +
    '<button type="submit">Suscribirme</button>' +
    '<p class="bl-news-status" id="blogNewsStatus" role="status"></p>' +
    '</form></section>';
}

function cardHtml(p, heading) {
  const href = ART + '/' + encodeURIComponent(p.slug);
  const date = formatDateEs(p.publishedAt);
  const mins = (p.readingMinutes || 1) + ' min de lectura';
  const cover = p.coverImage
    ? '<img src="' + escapeAttr(p.coverImage) + '" alt="' + escapeAttr(p.title) + '" loading="lazy" decoding="async">'
    : '<div class="bl-card-ph" aria-hidden="true"></div>';
  const cat = p.category ? '<span class="bl-chip">' + escapeHtml(p.category) + '</span>' : '';
  const h = heading || 'h3';
  return '<article class="bl-card" data-title="' + escapeAttr((p.title || '').toLowerCase()) +
    '" data-excerpt="' + escapeAttr((p.excerpt || '').toLowerCase()) +
    '" data-category="' + escapeAttr((p.category || '').toLowerCase()) +
    '" data-tags="' + escapeAttr((p.tags || []).join(',').toLowerCase()) + '">' +
    '<a class="bl-card-media" href="' + href + '">' + cover + '</a>' +
    '<div class="bl-card-body">' +
    '<p class="bl-meta">' + cat + (date ? '<time datetime="' + escapeAttr(p.publishedAt || '') + '">' + escapeHtml(date) + '</time>' : '') +
    '<span>' + escapeHtml(mins) + '</span></p>' +
    '<' + h + '><a href="' + href + '">' + escapeHtml(p.title) + '</a></' + h + '>' +
    (p.excerpt ? '<p class="bl-excerpt">' + escapeHtml(p.excerpt) + '</p>' : '') +
    '</div></article>';
}

function emptyState() {
  return '<div class="bl-empty">' +
    '<p class="bl-kicker">Artículos · Noticias y avances</p>' +
    '<h2>Aún no hay artículos publicados</h2>' +
    '<p>Estamos preparando notas editoriales sobre materiales, aplicación y avances de Laboratorio. Vuelva pronto, o consulte las fichas de caracterización.</p>' +
    '<a class="bl-btn" href="/laboratorio/materials">Ver fichas de materiales</a>' +
    '</div>';
}

function layout(opts, body) {
  const canonical = opts.canonical;
  const title = opts.title;
  const description = opts.description;
  const og = opts.og || DEFAULT_OG;
  const ogType = opts.ogType || 'website';
  const robots = opts.robots || 'index, follow';
  const jsonLd = jsonLdScripts(opts.jsonLd);
  const crumbs = opts.crumbs ? crumbsHtml(opts.crumbs) : '';
  return '<!DOCTYPE html>\n<html lang="es-MX">\n<head>\n' +
    '<meta charset="UTF-8">\n<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">\n' +
    '<title>' + escapeHtml(title) + '</title>\n' +
    '<meta name="description" content="' + escapeAttr(description) + '">\n' +
    '<meta name="robots" content="' + escapeAttr(robots) + '">\n' +
    '<link rel="canonical" href="' + escapeAttr(canonical) + '">\n' +
    '<link rel="alternate" type="application/rss+xml" title="Artículos Laboratorio S-35" href="' + ORIGIN + ART + '/rss.xml">\n' +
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
    '<link rel="stylesheet" href="/laboratorio/materialab.css">\n' +
    '<link rel="stylesheet" href="/blog.css">\n' +
    '<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0/css/all.min.css">\n' +
    jsonLd +
    '</head>\n<body class="ml-page bl-lab" data-ml-page="' + escapeAttr(opts.page || 'articulos') + '">\n' +
    s35Nav() + '\n' +
    '<div class="ml-subnav"><div class="ml-subnav-inner"><nav class="ml-subnav-links">' +
    navLinks(opts.path || ART) + '</nav>' +
    '<a class="ml-subnav-back" href="/">← S-35</a></div></div>\n' +
    crumbs + '\n' +
    body + '\n' +
    mlFooter() + '\n' +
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

function renderHub(posts) {
  const cards = (posts || []).map(listCard).filter(Boolean);
  const desc = 'Laboratorio S-35: artículos, noticias y avances, y el compendio de materiales y materias primas caracterizadas en Culiacán, Sinaloa.';
  const crumbs = [
    { name: 'S-35', path: '/' },
    { name: 'Laboratorio', path: '/laboratorio' },
  ];
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'Laboratorio | Productos S-35',
      description: desc,
      url: ORIGIN + '/laboratorio',
      inLanguage: 'es-MX',
      isPartOf: { '@type': 'WebSite', name: 'Productos S-35', url: ORIGIN },
      about: { '@id': ORIGIN + '#organization' },
      publisher: orgLd(),
    },
    breadcrumbLd(crumbs),
    Object.assign(orgLd(), { '@id': ORIGIN + '#organization' }),
  ];
  const recent = cards.length
    ? '<div class="bl-grid bl-grid--hub">' + cards.slice(0, 6).map(function (p) { return cardHtml(p, 'h3'); }).join('') + '</div>'
    : emptyState();
  const cats = categoryCards().map(function (c) {
    return '<a class="ml-hub-cat" href="' + escapeAttr(c.href) + '">' +
      '<span class="ml-hub-cat-code">' + escapeHtml(c.id) + '</span>' +
      '<span>' + escapeHtml(c.name) + '</span></a>';
  }).join('');

  const body = '<main class="bl-main bl-main--hub">' +
    '<header class="bl-hero">' +
    '<p class="bl-kicker">División de investigación de materiales</p>' +
    '<h1>Laboratorio</h1>' +
    '<p class="bl-lead">Dos pilares: el archivo editorial de artículos, noticias y avances, y el compendio de fichas de caracterización de materias primas (datos MEAS, REF y OBS).</p>' +
    '</header>' +
    '<section class="ml-hub-pillar" aria-labelledby="hub-articulos">' +
    '<p class="bl-kicker">Artículos · Noticias y avances</p>' +
    '<h2 id="hub-articulos">Artículos, noticias y avances</h2>' +
    '<p class="bl-lead">Notas editoriales. No sustituyen las fichas técnicas de caracterización.</p>' +
    recent +
    '<p class="ml-hub-more"><a class="bl-btn" href="' + ART + '">Ver todos los artículos</a></p>' +
    newsletterBlock() +
    '</section>' +
    '<section class="ml-hub-pillar" aria-labelledby="hub-materiales">' +
    '<p class="bl-kicker">Fichas de caracterización · MEAS · REF · OBS</p>' +
    '<h2 id="hub-materiales">Compendio de materiales y materias primas</h2>' +
    '<p class="bl-lead">Acceso por categoría a las fichas técnicas del archivo abierto.</p>' +
    '<div class="ml-hub-cats">' + cats + '</div>' +
    '<p class="ml-hub-more"><a class="bl-btn" href="/laboratorio/materials">Índice de materiales</a></p>' +
    '<nav class="ml-hub-links" aria-label="Otras páginas de Laboratorio">' +
    '<a href="/laboratorio/research">Investigación</a>' +
    '<a href="/laboratorio/methodology">Metodología</a>' +
    '<a href="/laboratorio/about">Acerca de</a>' +
    '</nav>' +
    '</section></main>';

  return layout({
    title: 'Laboratorio | Productos S-35',
    description: desc,
    canonical: ORIGIN + '/laboratorio',
    ogType: 'website',
    jsonLd: jsonLd,
    path: '/laboratorio',
    page: 'hub',
    crumbs: crumbs,
  }, body);
}

function renderIndex(posts) {
  const cards = (posts || []).map(listCard);
  const featured = cards[0];
  const rest = cards.slice(1);
  const filters = uniqueFilters(cards);
  const desc = 'Artículos, noticias y avances de Laboratorio S-35. Notas editoriales sobre materiales, aplicación y caracterización — distintas de las fichas MEAS, REF y OBS.';
  const crumbs = [
    { name: 'S-35', path: '/' },
    { name: 'Laboratorio', path: '/laboratorio' },
    { name: 'Artículos', path: ART },
  ];
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': ['Blog', 'CollectionPage'],
      name: 'Artículos · Laboratorio S-35',
      description: desc,
      url: ORIGIN + ART,
      inLanguage: 'es-MX',
      publisher: orgLd(),
    },
    breadcrumbLd(crumbs),
  ];

  let featuredHtml = '';
  if (featured) {
    const href = ART + '/' + encodeURIComponent(featured.slug);
    const date = formatDateEs(featured.publishedAt);
    const cover = featured.coverImage
      ? '<img src="' + escapeAttr(featured.coverImage) + '" alt="' + escapeAttr(featured.title) + '">'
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
    '<p class="bl-kicker">Artículos · Noticias y avances</p>' +
    '<h1>Artículos</h1>' +
    '<p class="bl-lead">Bitácora editorial de Laboratorio. Estas notas no sustituyen las fichas de caracterización con datos medidos (MEAS), de referencia (REF) u observados (OBS).</p>' +
    '</header>' +
    featuredHtml +
    toolbar +
    (rest.length || !featured ? grid : '<div class="bl-grid" id="blogGrid"></div>') +
    '<p class="bl-none" id="blogNone" hidden>No hay artículos con ese criterio.</p>' +
    newsletterBlock() +
    '</main>';

  return layout({
    title: 'Artículos, noticias y avances | Laboratorio S-35',
    description: desc,
    canonical: ORIGIN + ART,
    ogType: 'website',
    jsonLd: jsonLd,
    path: ART,
    page: 'articulos',
    crumbs: crumbs,
  }, body);
}

function relatedMaterialsBlock(post) {
  const related = relatedMaterialsForPost(post, 6);
  if (!related.length) {
    return '<section class="bl-related-materials">' +
      '<p class="bl-kicker">Fichas de caracterización</p>' +
      '<h2>Fichas de materiales relacionadas</h2>' +
      '<p>Consulte el <a href="/laboratorio/materials">índice de materiales</a> para datos medidos (MEAS), de referencia (REF) y observaciones (OBS).</p>' +
      '</section>';
  }
  const list = related.map(function (m) {
    return '<li><a href="' + escapeAttr(m.href) + '">' + escapeHtml(m.name) +
      '</a> <span class="bl-chip">' + escapeHtml(m.code) + '</span></li>';
  }).join('');
  return '<section class="bl-related-materials">' +
    '<p class="bl-kicker">Fichas de caracterización · MEAS · REF · OBS</p>' +
    '<h2>Fichas de materiales relacionadas</h2>' +
    '<p>Estas fichas documentan datos de laboratorio. El artículo anterior es editorial.</p>' +
    '<ul class="ml-related-list">' + list + '</ul>' +
    '</section>';
}

function renderArticle(post, related) {
  const url = articleUrl(post.slug);
  const title = (post.metaTitle || post.title) + ' | Laboratorio S-35';
  const description = post.metaDescription || post.excerpt || post.title;
  const date = formatDateEs(post.publishedAt);
  const og = post.coverImage || DEFAULT_OG;
  const wa = whatsappUrl(post.title);
  const shareText = encodeURIComponent(post.title + ' — Laboratorio S-35');
  const shareUrl = encodeURIComponent(url);
  const tags = (post.tags || []).map(function (t) {
    return '<span class="bl-chip">' + escapeHtml(t) + '</span>';
  }).join('');
  const relatedHtml = (related || []).length
    ? '<section class="bl-related"><p class="bl-kicker">También le puede interesar</p>' +
      '<div class="bl-grid bl-grid--3">' + related.map(function (r) { return cardHtml(listCard(r)); }).join('') +
      '</div></section>'
    : '';
  const crumbs = [
    { name: 'S-35', path: '/' },
    { name: 'Laboratorio', path: '/laboratorio' },
    { name: 'Artículos', path: ART },
    { name: post.title, path: ART + '/' + post.slug },
  ];
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: post.title,
      description: description,
      image: og,
      datePublished: post.publishedAt || undefined,
      dateModified: post.updatedAt || post.publishedAt || undefined,
      inLanguage: 'es-MX',
      author: { '@type': 'Organization', name: post.author || 'Productos S-35' },
      publisher: orgLd(),
      mainEntityOfPage: { '@type': 'WebPage', '@id': url },
      keywords: (post.tags || []).join(', '),
    },
    breadcrumbLd(crumbs),
  ];

  const cover = post.coverImage
    ? '<figure class="bl-cover"><img src="' + escapeAttr(post.coverImage) + '" alt="' + escapeAttr(post.title) + '"></figure>'
    : '';

  const body = '<main class="bl-main bl-main--article">' +
    '<header class="bl-article-head">' +
    '<p class="bl-kicker"><a href="' + ART + '">Artículos · Noticias y avances</a>' +
    (post.category ? ' · ' + escapeHtml(post.category) : '') + '</p>' +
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
    relatedMaterialsBlock(post) +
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
    path: ART + '/' + post.slug,
    page: 'articulo',
    crumbs: crumbs,
  }, body);
}

function renderNotFound() {
  const crumbs = [
    { name: 'S-35', path: '/' },
    { name: 'Laboratorio', path: '/laboratorio' },
    { name: 'Artículos', path: ART },
  ];
  const body = '<main class="bl-main">' +
    '<header class="bl-hero">' +
    '<p class="bl-kicker"><a href="' + ART + '">Artículos · Noticias y avances</a></p>' +
    '<h1>Artículo no encontrado</h1>' +
    '<p class="bl-lead">Ese enlace no corresponde a un artículo publicado. Revise el índice o las fichas de materiales.</p>' +
    '<p><a class="bl-btn" href="' + ART + '">Ver artículos</a></p>' +
    '</header></main>';
  return layout({
    title: 'Artículo no encontrado | Laboratorio S-35',
    description: 'El artículo solicitado no está publicado.',
    canonical: ORIGIN + ART,
    robots: 'noindex, follow',
    path: ART,
    crumbs: crumbs,
  }, body);
}

module.exports = { renderHub, renderIndex, renderArticle, renderNotFound, ORIGIN, ART };

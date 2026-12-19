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
const ART = ARTICLE_PATH;
const ORG_LOGO = ORIGIN + '/Assets/Logotipo_Principal.png';
const OG_PATH = '/laboratorio/img/og-laboratorio.jpg';
const DEFAULT_OG = ORIGIN + OG_PATH;
const OG_ALT = 'Planos arquitectónicos de microconcreto con sombras de luz natural, Laboratorio S-35';
const HERO_IMG = '/laboratorio/img/hero-laboratorio.webp';
const PILLAR_ART = '/laboratorio/img/pillar-articulos.webp';
const PILLAR_MAT = '/laboratorio/img/pillar-materiales.webp';
const PILLAR_MET = '/laboratorio/img/pillar-metodologia.webp';
const HERO_ALT = 'Planos arquitectónicos de microconcreto y estuco mineral con sombras diagonales de luz natural';
const ART_ALT = 'Muro de microconcreto claro con sombras geométricas de luz natural';
const MAT_ALT = 'Macro de polvos minerales en tonos grises con micro-relieves y luz rasante';
const MET_ALT = 'Transición de acabado: agregado de piedra caliza expuesta, basecoat mineral llaneado y microconcreto liso';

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
    logo: { '@type': 'ImageObject', url: ORG_LOGO },
  };
}

function ogImageLd() {
  return {
    '@type': 'ImageObject',
    url: DEFAULT_OG,
    width: 1200,
    height: 630,
    caption: OG_ALT,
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

function imgTag(src, alt, opts) {
  const o = opts || {};
  const w = o.width || 1152;
  const h = o.height || 720;
  const loading = o.loading || 'lazy';
  const fp = o.fetchpriority ? ' fetchpriority="' + o.fetchpriority + '"' : '';
  return '<img src="' + escapeAttr(src) + '" alt="' + escapeAttr(alt) +
    '" width="' + w + '" height="' + h +
    '" loading="' + loading + '" decoding="async"' + fp + '>';
}

function coverFor(p, fallbackAlt) {
  if (p && p.coverImage) {
    return { src: p.coverImage, alt: p.title || fallbackAlt || 'Imagen editorial de Laboratorio S-35' };
  }
  return { src: PILLAR_ART, alt: fallbackAlt || 'Imagen editorial de Laboratorio S-35' };
}

function newsletterBlock() {
  return '<section class="bl-news" id="boletin" aria-labelledby="bl-news-title">' +
    '<p class="bl-kicker" id="bl-news-title">Boletín</p>' +
    '<div class="bl-news-row">' +
    '<p class="bl-news-text">Notas editoriales de Laboratorio S-35. Distintas de las fichas MEAS, REF y OBS: avances, criterios de uso y noticias técnicas.</p>' +
    '<div class="bl-news-form-wrap">' +
    '<form class="bl-news-form" id="blogNewsletter" novalidate>' +
    '<label class="bl-sr" for="blogEmail">Correo electrónico</label>' +
    '<input id="blogEmail" name="email" type="email" autocomplete="email" required placeholder="su@correo.com" aria-describedby="blogNewsStatus">' +
    '<button type="submit">Suscribirme</button>' +
    '</form>' +
    '<p class="bl-news-status" id="blogNewsStatus" role="status"></p>' +
    '</div></div></section>';
}

function waIcon() {
  return '<svg class="bl-wa-icon" viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" focusable="false">' +
    '<path fill="currentColor" d="M12.04 2C6.58 2 2.15 6.4 2.15 11.84c0 1.72.45 3.4 1.3 4.88L2 22l5.43-1.42a10 10 0 0 0 4.61 1.17h.01c5.46 0 9.89-4.4 9.89-9.84C21.94 6.4 17.5 2 12.04 2zm5.76 14.16c-.24.68-1.4 1.25-1.94 1.33-.5.07-1.13.1-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.26-4.78-4.2-4.93-4.4-.14-.2-1.18-1.57-1.18-3 0-1.42.74-2.12 1-2.41.24-.27.64-.39 1.02-.39.12 0 .24 0 .34.01.3.01.45.03.65.5.24.56.82 2 .89 2.15.07.14.12.31.02.5-.1.2-.15.32-.3.5-.14.17-.3.38-.43.51-.14.14-.29.29-.12.56.16.27.73 1.2 1.57 1.95 1.08.96 1.99 1.26 2.27 1.4.27.14.43.12.59-.07.16-.2.7-.81.88-1.09.18-.27.37-.23.62-.14.25.09 1.57.74 1.84.88.27.13.45.2.52.31.07.12.07.68-.17 1.36z"/>' +
    '</svg>';
}

function whatsappBlock(title, heading) {
  const wa = whatsappUrl(title);
  const h = heading || '¿Dudas sobre este material? Escríbanos por WhatsApp';
  return '<aside class="bl-wa">' +
    waIcon() +
    '<div class="bl-wa-copy">' +
    '<h2>' + escapeHtml(h) + '</h2>' +
    '<p>El mensaje incluye el contexto de esta página para que el equipo técnico sepa de qué se trata.</p>' +
    '</div>' +
    '<a class="bl-btn" href="' + escapeAttr(wa) + '" target="_blank" rel="noopener">Consultar por WhatsApp</a>' +
    '</aside>';
}

function cardHtml(p, heading) {
  const href = ART + '/' + encodeURIComponent(p.slug);
  const date = formatDateEs(p.publishedAt);
  const mins = (p.readingMinutes || 1) + ' min';
  const cover = coverFor(p);
  const cat = p.category ? '<span class="bl-kicker">' + escapeHtml(p.category) + '</span>' : '';
  const h = heading || 'h3';
  return '<article class="bl-card" data-title="' + escapeAttr((p.title || '').toLowerCase()) +
    '" data-excerpt="' + escapeAttr((p.excerpt || '').toLowerCase()) +
    '" data-category="' + escapeAttr((p.category || '').toLowerCase()) +
    '" data-tags="' + escapeAttr((p.tags || []).join(',').toLowerCase()) + '">' +
    '<a class="bl-card-media" href="' + href + '">' +
    imgTag(cover.src, cover.alt, { loading: 'lazy' }) +
    '</a>' +
    '<div class="bl-card-body">' +
    cat +
    '<' + h + '><a href="' + href + '">' + escapeHtml(p.title) + '</a></' + h + '>' +
    (p.excerpt ? '<p class="bl-excerpt">' + escapeHtml(p.excerpt) + '</p>' : '') +
    '<p class="bl-meta">' +
    (date ? '<time datetime="' + escapeAttr(p.publishedAt || '') + '">' + escapeHtml(date) + '</time>' : '') +
    '<span>' + escapeHtml(mins) + '</span></p>' +
    '</div></article>';
}

function emptyState() {
  return '<div class="bl-empty">' +
    '<div class="bl-empty-media">' +
    imgTag(PILLAR_ART, ART_ALT, { loading: 'lazy' }) +
    '</div>' +
    '<div class="bl-empty-copy">' +
    '<h2>Próximamente: notas editoriales de Laboratorio</h2>' +
    '<p>Estamos preparando artículos, noticias y avances sobre materiales pétreos. Mientras tanto, consulte las fichas de caracterización o suscríbase al boletín.</p>' +
    '<a class="bl-text-link" href="/laboratorio/materials">Índice de materiales ↗</a>' +
    '</div></div>';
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
  const ogIsDefault = og === DEFAULT_OG;
  const ogDims = ogIsDefault
    ? '<meta property="og:image:width" content="1200">\n' +
      '<meta property="og:image:height" content="630">\n'
    : '';
  const preload = opts.preloadImage
    ? '<link rel="preload" as="image" href="' + escapeAttr(opts.preloadImage) + '">\n'
    : '';
  return '<!DOCTYPE html>\n<html lang="es-MX">\n<head>\n' +
    '<meta charset="UTF-8">\n<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">\n' +
    '<title>' + escapeHtml(title) + '</title>\n' +
    '<meta name="description" content="' + escapeAttr(description) + '">\n' +
    '<meta name="robots" content="' + escapeAttr(robots) + '">\n' +
    '<link rel="canonical" href="' + escapeAttr(canonical) + '">\n' +
    preload +
    '<link rel="alternate" type="application/rss+xml" title="Artículos Laboratorio S-35" href="' + ORIGIN + ART + '/rss.xml">\n' +
    '<meta property="og:type" content="' + escapeAttr(ogType) + '">\n' +
    '<meta property="og:locale" content="es_MX">\n' +
    '<meta property="og:site_name" content="Productos S-35">\n' +
    '<meta property="og:url" content="' + escapeAttr(canonical) + '">\n' +
    '<meta property="og:title" content="' + escapeAttr(title) + '">\n' +
    '<meta property="og:description" content="' + escapeAttr(description) + '">\n' +
    '<meta property="og:image" content="' + escapeAttr(og) + '">\n' +
    ogDims +
    '<meta property="og:image:alt" content="' + escapeAttr(opts.ogAlt || OG_ALT) + '">\n' +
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

function featuredHtml(featured, kicker) {
  if (!featured) return '';
  const href = ART + '/' + encodeURIComponent(featured.slug);
  const date = formatDateEs(featured.publishedAt);
  const cover = coverFor(featured);
  const cat = featured.category
    ? '<span class="bl-chip bl-chip--solid">' + escapeHtml(featured.category) + '</span>'
    : '<span class="bl-kicker">' + escapeHtml(kicker || 'Artículo reciente') + '</span>';
  return '<a class="bl-featured" href="' + href + '"' +
    ' data-title="' + escapeAttr((featured.title || '').toLowerCase()) +
    '" data-excerpt="' + escapeAttr((featured.excerpt || '').toLowerCase()) +
    '" data-category="' + escapeAttr((featured.category || '').toLowerCase()) +
    '" data-tags="' + escapeAttr((featured.tags || []).join(',').toLowerCase()) + '">' +
    '<div class="bl-featured-copy">' +
    cat +
    '<h2>' + escapeHtml(featured.title) + '</h2>' +
    '<p class="bl-meta"><time datetime="' + escapeAttr(featured.publishedAt || '') + '">' + escapeHtml(date) + '</time>' +
    '<span>' + escapeHtml(String(featured.readingMinutes || 1)) + ' min</span></p>' +
    (featured.excerpt ? '<p class="bl-excerpt">' + escapeHtml(featured.excerpt) + '</p>' : '') +
    '<span class="bl-more">Leer artículo</span>' +
    '</div>' +
    '<div class="bl-featured-media">' +
    imgTag(cover.src, cover.alt, { loading: 'lazy' }) +
    '</div></a>';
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
      image: DEFAULT_OG,
      primaryImageOfPage: ogImageLd(),
      isPartOf: { '@type': 'WebSite', name: 'Productos S-35', url: ORIGIN },
      about: { '@id': ORIGIN + '#organization' },
      publisher: orgLd(),
    },
    breadcrumbLd(crumbs),
    Object.assign(orgLd(), { '@id': ORIGIN + '#organization' }),
  ];

  let articlesInner;
  if (cards.length) {
    const featured = cards[0];
    const rest = cards.slice(1, 4);
    articlesInner = featuredHtml(featured, 'Artículo reciente') +
      (rest.length ? '<div class="bl-grid bl-grid--hub">' + rest.map(function (p) { return cardHtml(p, 'h3'); }).join('') + '</div>' : '') +
      '<p class="ml-hub-more"><a class="bl-text-link" href="' + ART + '">Ver todos los artículos →</a></p>';
  } else {
    articlesInner = emptyState() +
      '<p class="ml-hub-more"><a class="bl-text-link" href="' + ART + '">Ver todos los artículos →</a></p>';
  }

  const catRows = categoryCards().map(function (c) {
    return '<a class="bl-index-row" href="' + escapeAttr(c.href) + '">' +
      '<span class="bl-index-code">' + escapeHtml(c.id) + '</span>' +
      '<span class="bl-index-name">' + escapeHtml(c.name) + '</span>' +
      '<span class="bl-index-go" aria-hidden="true">↗</span></a>';
  }).join('');

  const body = '<main class="bl-main bl-main--hub">' +
    '<header class="bl-split bl-hero-lab">' +
    '<div class="bl-split-copy">' +
    '<p class="bl-kicker">S35®Tech · Laboratorio de Materiales Pétreos</p>' +
    '<h1>Laboratorio</h1>' +
    '<p class="bl-lead">Artículos, noticias y avances sobre materiales pétreos, y el compendio de materias primas caracterizadas en Culiacán.</p>' +
    '<p class="bl-hero-actions">' +
    '<a class="bl-btn" href="' + ART + '">Ver artículos</a>' +
    '<a class="bl-text-link" href="/laboratorio/materials">Índice de materiales</a>' +
    '</p></div>' +
    '<div class="bl-split-media bl-hero-media">' +
    imgTag(HERO_IMG, HERO_ALT, { width: 1280, height: 720, loading: 'eager', fetchpriority: 'high' }) +
    '</div></header>' +
    '<section class="bl-section" aria-labelledby="hub-articulos">' +
    '<p class="bl-kicker bl-kicker--num">01 — Artículos</p>' +
    '<h2 id="hub-articulos">Artículos, noticias y avances</h2>' +
    '<p class="bl-lead">Notas editoriales. No sustituyen las fichas técnicas de caracterización.</p>' +
    articlesInner +
    '</section>' +
    '<section class="bl-section" aria-labelledby="hub-materiales">' +
    '<p class="bl-kicker bl-kicker--num">02 — Compendio de materiales</p>' +
    '<h2 id="hub-materiales">Compendio de materiales y materias primas</h2>' +
    '<p class="bl-lead">Acceso por categoría a las fichas técnicas del archivo abierto (MEAS, REF, OBS).</p>' +
    '<div class="bl-split bl-split--invert">' +
    '<div class="bl-split-media">' +
    imgTag(PILLAR_MAT, MAT_ALT, { loading: 'lazy' }) +
    '</div>' +
    '<div class="bl-split-copy">' +
    '<div class="bl-index-list">' + catRows + '</div>' +
    '<p class="ml-hub-more"><a class="bl-text-link" href="/laboratorio/materials">Índice de materiales ↗</a></p>' +
    '</div></div></section>' +
    '<section class="bl-section" aria-labelledby="hub-metodo">' +
    '<p class="bl-kicker bl-kicker--num">03 — Investigación y metodología</p>' +
    '<h2 id="hub-metodo">Investigación y metodología</h2>' +
    '<div class="bl-split-media bl-method-media">' +
    imgTag(PILLAR_MET, MET_ALT, { loading: 'lazy' }) +
    '</div>' +
    '<div class="bl-method-cols">' +
    '<a class="bl-method-col" href="/laboratorio/research"><span class="bl-kicker">Archivo</span><strong>Investigación <span aria-hidden="true">↗</span></strong></a>' +
    '<a class="bl-method-col" href="/laboratorio/methodology"><span class="bl-kicker">Proceso</span><strong>Metodología <span aria-hidden="true">↗</span></strong></a>' +
    '<a class="bl-method-col" href="/laboratorio/about"><span class="bl-kicker">División</span><strong>Acerca de <span aria-hidden="true">↗</span></strong></a>' +
    '</div></section>' +
    newsletterBlock() +
    whatsappBlock('Laboratorio') +
    '</main>';

  return layout({
    title: 'Laboratorio | Productos S-35',
    description: desc,
    canonical: ORIGIN + '/laboratorio',
    og: DEFAULT_OG,
    ogType: 'website',
    jsonLd: jsonLd,
    path: '/laboratorio',
    page: 'hub',
    crumbs: crumbs,
    preloadImage: HERO_IMG,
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
      image: DEFAULT_OG,
      primaryImageOfPage: ogImageLd(),
      publisher: orgLd(),
    },
    breadcrumbLd(crumbs),
  ];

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
    ? '<aside class="bl-index-nav">' +
      '<p class="bl-kicker">Categorías</p>' +
      '<div class="bl-filters" role="toolbar" aria-label="Filtrar por tema">' + chips + '</div>' +
      '<label class="bl-search"><span class="bl-sr">Buscar</span>' +
      '<input type="search" id="blogSearch" placeholder="Buscar artículos" autocomplete="off">' +
      '</label></aside>'
    : '';

  const body = '<main class="bl-main bl-main--index">' +
    '<header class="bl-index-head">' +
    '<div class="bl-index-head-copy">' +
    '<p class="bl-kicker">Artículos · Noticias y avances</p>' +
    '<h1>Artículos</h1>' +
    '<p class="bl-lead bl-lead--meta">Bitácora editorial de Laboratorio. Estas notas no sustituyen las fichas de caracterización con datos medidos (MEAS), de referencia (REF) u observados (OBS).</p>' +
    '</div>' +
    '<div class="bl-index-head-media">' +
    imgTag(PILLAR_ART, ART_ALT, { loading: 'lazy' }) +
    '</div></header>' +
    '<div class="bl-index-layout">' +
    toolbar +
    '<div class="bl-index-body">' +
    featuredHtml(featured) +
    (rest.length || !featured ? grid : '<div class="bl-grid" id="blogGrid"></div>') +
    '<p class="bl-none" id="blogNone" hidden>No hay artículos con ese criterio.</p>' +
    '</div></div>' +
    newsletterBlock() +
    '</main>';

  return layout({
    title: 'Artículos, noticias y avances | Laboratorio S-35',
    description: desc,
    canonical: ORIGIN + ART,
    og: DEFAULT_OG,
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

function shareRow(url, title, wa) {
  const shareText = encodeURIComponent(title + ' — Laboratorio S-35');
  const shareUrl = encodeURIComponent(url);
  return '<div class="bl-share" role="group" aria-label="Compartir">' +
    '<span>Compartir</span>' +
    '<a href="' + wa + '" target="_blank" rel="noopener">WhatsApp</a>' +
    '<a href="https://www.facebook.com/sharer/sharer.php?u=' + shareUrl + '" target="_blank" rel="noopener">Facebook</a>' +
    '<a href="https://twitter.com/intent/tweet?text=' + shareText + '&url=' + shareUrl + '" target="_blank" rel="noopener">X</a>' +
    '<button type="button" class="bl-copy" data-copy="' + escapeAttr(url) + '">Copiar enlace</button>' +
    '</div>';
}

function renderArticle(post, related) {
  const url = articleUrl(post.slug);
  const title = (post.metaTitle || post.title) + ' | Laboratorio S-35';
  const description = post.metaDescription || post.excerpt || post.title;
  const date = formatDateEs(post.publishedAt);
  const og = post.coverImage || DEFAULT_OG;
  const wa = whatsappUrl(post.title);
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
  const cover = coverFor(post, post.title);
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

  const body = '<main class="bl-main bl-main--article">' +
    '<header class="bl-article-head">' +
    (post.category
      ? '<p class="bl-chip bl-chip--solid">' + escapeHtml(post.category) + '</p>'
      : '<p class="bl-kicker"><a href="' + ART + '">Artículos · Noticias y avances</a></p>') +
    '<h1>' + escapeHtml(post.title) + '</h1>' +
    (post.excerpt ? '<p class="bl-lead">' + escapeHtml(post.excerpt) + '</p>' : '') +
    '<p class="bl-meta">' +
    (date ? '<time datetime="' + escapeAttr(post.publishedAt || '') + '">' + escapeHtml(date) + '</time>' : '') +
    '<span>' + escapeHtml(String(post.readingMinutes || 1)) + ' min de lectura</span>' +
    '<span>' + escapeHtml(post.author || 'Productos S-35') + '</span>' +
    '</p>' +
    (tags ? '<p class="bl-tags">' + tags + '</p>' : '') +
    shareRow(url, post.title, wa) +
    '</header>' +
    '<figure class="bl-cover">' +
    imgTag(cover.src, cover.alt, { loading: 'eager', fetchpriority: 'high' }) +
    '</figure>' +
    '<article class="bl-prose">' + (post.contentHtml || '') + '</article>' +
    relatedMaterialsBlock(post) +
    whatsappBlock(post.title, '¿Necesita ficha, rendimiento o cotización?') +
    '<a class="bl-wa-dock" href="' + escapeAttr(wa) + '" target="_blank" rel="noopener">' +
    waIcon() + ' WhatsApp</a>' +
    relatedHtml +
    newsletterBlock() +
    '</main>';

  return layout({
    title: title,
    description: description,
    canonical: url,
    og: og,
    ogAlt: post.coverImage ? post.title : OG_ALT,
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

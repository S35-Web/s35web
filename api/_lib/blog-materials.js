'use strict';

const archive = require('../../content/research');
const { CATEGORIES } = archive.taxonomy;

function fold(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function wordMatch(hay, term) {
  const t = fold(term).trim();
  if (!t || t.length < 3) return false;
  const escaped = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (t.length <= 4) {
    return new RegExp('(?:^|[^a-z0-9])' + escaped + '(?:$|[^a-z0-9])').test(hay);
  }
  return hay.indexOf(t) !== -1;
}

function postHaystack(post) {
  return fold([
    post.title,
    post.excerpt,
    post.category,
    post.slug,
    post.metaTitle,
    post.metaDescription,
  ].concat(post.tags || []).join(' '));
}

function relatedMaterialsForPost(post, limit) {
  const hay = postHaystack(post);
  const n = limit || 6;
  const hits = [];
  archive.documentedMaterials().forEach(function (m) {
    const cat = CATEGORIES[m.category];
    const keys = [
      m.slug.replace(/-/g, ' '),
      m.slug,
      m.code,
      m.name && m.name.es,
      m.name && m.name.en,
    ];
    if (cat) keys.push(cat.es, cat.en, cat.singular && cat.singular.es, cat.singular && cat.singular.en);
    let score = 0;
    keys.forEach(function (k) {
      if (wordMatch(hay, k)) score += String(k).length;
    });
    if (score) hits.push({ material: m, score: score });
  });
  hits.sort(function (a, b) { return b.score - a.score; });
  return hits.slice(0, n).map(function (h) {
    return {
      slug: h.material.slug,
      name: h.material.name.es,
      code: h.material.code,
      category: h.material.category,
      href: '/laboratorio/materials/' + h.material.slug,
    };
  });
}

function postsRelatedToMaterial(posts, slug) {
  const key = String(slug || '').trim();
  if (!key) return [];
  return (posts || []).filter(function (p) {
    return relatedMaterialsForPost(p, 24).some(function (r) { return r.slug === key; });
  });
}

function categoryCards() {
  return ['AGG', 'MIN', 'BND', 'FIL', 'ADM', 'PIG'].map(function (id) {
    const cat = CATEGORIES[id];
    return {
      id: id,
      name: cat.es,
      href: '/laboratorio/materials?cat=' + id,
    };
  });
}

module.exports = {
  relatedMaterialsForPost,
  postsRelatedToMaterial,
  categoryCards,
};

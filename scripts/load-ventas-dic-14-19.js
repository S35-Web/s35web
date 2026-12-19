#!/usr/bin/env node
'use strict';

/**
 * Carga idempotente de las ventas del 14 al 19 de diciembre de 2026
 * (29 del primer lote + 4 faltantes del 19: 64675–64678).
 *
 * s35web no usa SQL. Las ventas vivas y el producto terminado están en Mongo
 * panel_state (s35_pos_sales y s35_finished_stock). Las notas del sistema viejo
 * entran por public/colaboradores/data/manual-sales-catchup.json: al abrir el
 * panel, promotePostOpeningCatchupReceipts las pasa a venta viva y
 * deductCatchupFinishedOnce baja el inventario de Culiacán una sola vez.
 *
 * Por defecto solo hace dry-run. No escribe Mongo.
 *   node scripts/load-ventas-dic-14-19.js
 *   node scripts/load-ventas-dic-14-19.js --write-catchup
 *
 * --write-catchup agrega al JSON local las notas cuyo folio todavía no está.
 * No modifica una nota que ya existe, aunque la hora sea distinta.
 * --apply se rechaza: este script no escribe la base de producción.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const PAYLOAD = path.join(__dirname, 'ventas-dic-14-19.json');
const CATCHUP = path.join(ROOT, 'public/colaboradores/data/manual-sales-catchup.json');
const CLIENTS = path.join(ROOT, 'public/colaboradores/data/clients-import.json');
const COMMERCE = require(path.join(ROOT, 'content/products/commerce.js'));

const DISPLAY = {
  'waxtard-blanco-perla': 'Waxtard Perla Premium S-35® (25KG)',
  'waxtard-extra-anclaje': 'Waxtard Extra Anclaje S-35®',
  'microconcreto-blanco-pulido': 'Microconcreto Blanco S-35® (25KG)',
  'cemento-plastico-concreto': 'Microconcreto Aparente S-35®',
  'pegaxpress-block': 'Pastablock PRO S-35®',
  'pegaxpress-psp': 'Adhesivo PSP PRO+ S35®'
};

const CLIENT_QUERIES = {
  'Francisco Javier Aispuro': ['francisco', 'javier', 'aispuro'],
  'María Guadalupe Peñuelas': ['maria', 'guadalupe', 'penuelas'],
  'Luis Cecilio Vega': ['luis', 'cecilio', 'vega'],
  'Grupo Vega': ['grupo', 'vega'],
  'Mirna García / Pisos y Complementos Navolato': ['mirna', 'garcia'],
  'Carvamat': ['carvamat'],
  'GMARBO': ['gmarbo']
};

function fold(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function minusOneHour(iso) {
  const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})$/);
  if (!m) throw new Error('Hora inválida: ' + iso);
  const dt = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]));
  dt.setUTCHours(dt.getUTCHours() - 1);
  const pad = (n) => String(n).padStart(2, '0');
  return dt.getUTCFullYear() + '-' + pad(dt.getUTCMonth() + 1) + '-' + pad(dt.getUTCDate()) +
    'T' + pad(dt.getUTCHours()) + ':' + pad(dt.getUTCMinutes()) + ':' + pad(dt.getUTCSeconds());
}

function resolveProduct(sku) {
  const row = COMMERCE.byId(sku);
  if (!row || !row.code) throw new Error('SKU sin código en commerce.js: ' + sku);
  if (!DISPLAY[sku]) throw new Error('SKU sin nombre de nota: ' + sku);
  return { product: row.productSlug || sku, name: DISPLAY[sku], code: row.code };
}

function resolveClient(label, clients) {
  if (!label) return null;
  const tokens = CLIENT_QUERIES[label];
  if (!tokens) throw new Error('Cliente sin regla de búsqueda: ' + label);
  const hits = clients.filter((c) => {
    const blob = fold([c.name, c.company, c.rfc].join(' '));
    return tokens.every((t) => blob.indexOf(t) >= 0);
  });
  if (hits.length !== 1) {
    const names = hits.map((c) => c.id + ' ' + c.name).join('; ') || '(ninguno)';
    throw new Error('Cliente ambiguo o ausente para "' + label + '": ' + names);
  }
  const c = hits[0];
  return {
    id: c.id,
    name: c.name,
    phone: c.phone || '',
    email: c.email || '',
    company: c.company || '',
    rfc: c.rfc || '',
    type: 'client'
  };
}

function lineItems(sale) {
  return sale.items.map((it) => {
    const prod = resolveProduct(it.sku);
    const qty = Number(it.qty);
    const price = Number(it.price);
    return {
      product: prod.product,
      name: prod.name,
      code: prod.code,
      unit: 'Pza',
      price: price,
      qty: qty,
      lineTotal: Math.round(price * qty * 100) / 100
    };
  });
}

function buildSale(sale, clients, dayIndex) {
  const items = lineItems(sale);
  const sum = items.reduce((n, it) => n + it.lineTotal, 0);
  if (Math.abs(sum - sale.total) > 0.001) {
    throw new Error('Folio ' + sale.folio + ' suma ' + sum + ' y el total dice ' + sale.total);
  }
  const client = resolveClient(sale.customer, clients);
  const issued = sale.issuedAt;
  const created = minusOneHour(issued);
  const day = issued.slice(0, 10);
  const billing = sale.billing;
  const pay = sale.paymentMethod;
  const meta = {
    source: 'old-panel',
    kind: 'receipt',
    receiptId: sale.folio,
    noteSuffix: 'a-' + dayIndex,
    note: sale.folio + 'a',
    observations: (sale.observations ? sale.observations + '; ' : '') +
      (client ? client.name : 'Mostrador') + ' ' + pay +
      (billing === 'facturado' ? ' fac' : '') +
      '; hora del sistema viejo ' + issued.slice(11, 16),
    year: Number(day.slice(0, 4)),
    month: Number(day.slice(5, 7)),
    day: Number(day.slice(8, 10)),
    city: 'culiacan',
    stockCity: 'culiacan',
    inventoryApplied: false,
    issuedAt: issued,
    timeRule: 'hora-expedida-minus-1h',
    branch: 'SUCURSAL UNO'
  };
  if (billing === 'facturado') meta.corteMark = 'F';
  else if (pay === 'tarjeta') meta.corteMark = 'C';
  return {
    id: 'sale-hist-rcpt-' + sale.folio,
    folio: 'HIST-R' + sale.folio,
    createdAt: created,
    customer: client ? client.name : 'Mostrador',
    clientId: client ? client.id : null,
    client: client,
    paymentMethod: pay,
    billing: billing,
    items: items,
    total: sale.total,
    user: 'import-historico',
    meta: meta,
    city: 'culiacan'
  };
}

function sameContent(existing, expected) {
  const diffs = [];
  if (Number(existing.total) !== Number(expected.total)) diffs.push('total ' + existing.total + ' vs ' + expected.total);
  if ((existing.paymentMethod || '') !== expected.paymentMethod) diffs.push('pago');
  if ((existing.billing || '') !== expected.billing) diffs.push('factura');
  const a = (existing.items || []).map((it) => it.product + 'x' + it.qty + '@' + it.price).join(',');
  const b = expected.items.map((it) => it.product + 'x' + it.qty + '@' + it.price).join(',');
  if (a !== b) diffs.push('productos ' + a + ' vs ' + b);
  const issued = existing.meta && existing.meta.issuedAt;
  if (issued !== expected.meta.issuedAt) diffs.push('hora ' + issued + ' vs ' + expected.meta.issuedAt);
  return diffs;
}

function indexCatchup(catchup) {
  const byFolio = new Map();
  (catchup.items || []).forEach((sale) => {
    const rid = sale && sale.meta && sale.meta.receiptId;
    if (rid == null || rid === '') return;
    const key = String(rid);
    if (!byFolio.has(key)) byFolio.set(key, []);
    byFolio.get(key).push(sale);
  });
  return byFolio;
}

function main() {
  const args = process.argv.slice(2);
  if (args.indexOf('--apply') >= 0) {
    console.error('Este script no escribe Mongo ni producción. Usa el dry-run y, solo en el JSON local, --write-catchup.');
    process.exit(2);
  }
  const write = args.indexOf('--write-catchup') >= 0;
  const payload = JSON.parse(fs.readFileSync(PAYLOAD, 'utf8'));
  const catchup = JSON.parse(fs.readFileSync(CATCHUP, 'utf8'));
  const clients = JSON.parse(fs.readFileSync(CLIENTS, 'utf8')).items;
  if (payload.sales.length !== 33) throw new Error('Se esperaban 33 ventas, hay ' + payload.sales.length);
  const grand = payload.sales.reduce((n, s) => n + s.total, 0);
  if (grand !== 76605) throw new Error('El total de las 33 no es 76605: ' + grand);

  const byFolio = indexCatchup(catchup);
  const dayCount = {};
  const plan = [];
  payload.sales.forEach((sale) => {
    const day = sale.issuedAt.slice(0, 10);
    dayCount[day] = (dayCount[day] || 0) + 1;
    const built = buildSale(sale, clients, dayCount[day]);
    const found = byFolio.get(String(sale.folio)) || [];
    if (found.length > 1) {
      plan.push({ folio: sale.folio, action: 'conflicto', detail: 'folio repetido ' + found.length + ' veces' });
      return;
    }
    if (found.length === 1) {
      const diffs = sameContent(found[0], built);
      plan.push({
        folio: sale.folio,
        action: 'omitir',
        detail: diffs.length ? 'ya existe; ' + diffs.join('; ') : 'ya existe, mismo contenido'
      });
      return;
    }
    plan.push({ folio: sale.folio, action: 'agregar', detail: built.createdAt + ' → ' + built.meta.issuedAt + ' $' + built.total, sale: built });
  });

  const excludedHit = payload.excluded.filter((row) => byFolio.has(String(row.folio)));
  console.log('Dry-run. No se escribió Mongo.');
  console.log('Ventas en el lote: 33. Total $76,605.');
  plan.forEach((row) => console.log(row.action.padEnd(8) + ' ' + row.folio + '  ' + row.detail));
  if (excludedHit.length) {
    console.log('Excluidas que sí están en el catch-up: ' + excludedHit.map((r) => r.folio).join(', '));
  } else {
    console.log('Excluidas ausentes del catch-up: ' + payload.excluded.map((r) => r.folio).join(', '));
  }

  const conflicts = plan.filter((r) => r.action === 'conflicto');
  if (conflicts.length) process.exit(1);

  if (!write) {
    const add = plan.filter((r) => r.action === 'agregar').length;
    const skip = plan.filter((r) => r.action === 'omitir').length;
    console.log('Resumen: agregar ' + add + ', omitir ' + skip + '. Nada escrito.');
    return;
  }

  const toAdd = plan.filter((r) => r.action === 'agregar').map((r) => r.sale);
  if (!toAdd.length) {
    console.log('Nada que agregar al catch-up.');
    return;
  }
  toAdd.forEach((sale) => catchup.items.push(sale));
  catchup.version = Number(catchup.version || 0) + 1;
  catchup.generatedAt = '2026-12-19';
  catchup.note += ' | 2026-12-19 SUCURSAL UNO Culiacán faltantes 64675–64678 ($18,070): 64675 Mostr tarj perso Microconcreto Blanco $360; 64676 F Carvamat transf 80×Perla@175 $14000; 64677 Mostr efe Perla $210; 64678 F GMARBO tarj 20×Perla@175 $3500. 64641–64674 no se tocan. Inventario pendiente: 101 Perla + 1 Microconcreto Blanco.';
  fs.writeFileSync(CATCHUP, JSON.stringify(catchup, null, 2) + '\n');
  console.log('Catch-up local actualizado: +' + toAdd.length + ' notas. Versión ' + catchup.version + '. Mongo no se tocó.');
}

main();

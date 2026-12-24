#!/usr/bin/env node
'use strict';

/**
 * Carga idempotente de las ventas del 19 al 24 de diciembre de 2026
 * (folios 64675–64698, sin 64686 ni 64695).
 *
 * s35web no usa SQL. Las ventas vivas y el producto terminado están en Mongo
 * panel_state (s35_pos_sales y s35_finished_stock). Las notas del sistema viejo
 * entran por public/colaboradores/data/manual-sales-catchup.json: al abrir el
 * panel, promotePostOpeningCatchupReceipts las pasa a venta viva y
 * deductCatchupFinishedOnce baja el inventario de Culiacán una sola vez.
 *
 * Por defecto solo hace dry-run. No escribe Mongo.
 *   node scripts/load-ventas-dic-19-24.js
 *   node scripts/load-ventas-dic-19-24.js --write-catchup
 *
 * --write-catchup agrega al JSON local las notas cuyo folio todavía no está.
 * No modifica una nota que ya existe, aunque la hora sea distinta.
 * --apply se rechaza: este script no escribe la base de producción.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const PAYLOAD = path.join(__dirname, 'ventas-dic-19-24.json');
const CATCHUP = path.join(ROOT, 'public/colaboradores/data/manual-sales-catchup.json');
const CLIENTS = path.join(ROOT, 'public/colaboradores/data/clients-import.json');
const COMMERCE = require(path.join(ROOT, 'content/products/commerce.js'));

const DISPLAY = {
  'waxtard-blanco-perla': 'Waxtard Perla Premium S-35® (25KG)',
  'waxtard-extra-anclaje': 'Waxtard Extra Anclaje S-35®',
  'microconcreto-blanco-pulido': 'Microconcreto Blanco S-35® (25KG)',
  'cemento-plastico-concreto': 'Microconcreto Aparente S-35®'
};

const CLIENT_QUERIES = {
  'CARVAMAT': ['carvamat'],
  'GMARBO': ['gmarbo'],
  'Industrias y Talleres Dalpersa': ['dalpersa'],
  'Supermercado La Competidora': ['competidora'],
  'Grupo Vega': ['grupo', 'vega'],
  'Karely Madrid / Materiales Madrid': ['karely', 'madrid']
};

const UNMATCHED_CUSTOMERS = {
  'Jesús Ramón Tamayo Robledo': 'JESUS RAMON TAMAYO ROBLEDO'
};

const NOTE_APPEND = ' | 2026-12-19 a 2026-12-24 SUCURSAL UNO Culiacán: 22 notas 64675–64698 (sin 64686 cotización Ricbor ni 64695 sustituida por 64696). Domingo 20-dic sin notas. Reemplaza el lote incompleto del PR #75.';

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
  if (UNMATCHED_CUSTOMERS[label]) {
    return { unmatched: true, name: UNMATCHED_CUSTOMERS[label] };
  }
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

function suffixFromMeta(sale) {
  const raw = sale && sale.meta && sale.meta.noteSuffix;
  const m = String(raw || '').match(/^a-(\d+)$/);
  return m ? Number(m[1]) : 0;
}

function existingSuffixByDay(catchup) {
  const max = {};
  (catchup.items || []).forEach((sale) => {
    const issued = sale && sale.meta && sale.meta.issuedAt;
    if (!issued) return;
    const day = String(issued).slice(0, 10);
    const n = suffixFromMeta(sale);
    if (n > (max[day] || 0)) max[day] = n;
  });
  return max;
}

function buildSale(sale, clients, dayIndex) {
  const items = lineItems(sale);
  const sum = items.reduce((n, it) => n + it.lineTotal, 0);
  if (Math.abs(sum - sale.total) > 0.001) {
    throw new Error('Folio ' + sale.folio + ' suma ' + sum + ' y el total dice ' + sale.total);
  }
  const resolved = resolveClient(sale.customer, clients);
  const unmatched = !!(resolved && resolved.unmatched);
  const client = unmatched ? null : resolved;
  const customerName = unmatched ? resolved.name : (client ? client.name : 'Mostrador');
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
      customerName + ' ' + pay +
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
    customer: customerName,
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

function qtyBySku(sales) {
  const qty = {};
  sales.forEach((sale) => {
    sale.items.forEach((it) => {
      qty[it.sku] = (qty[it.sku] || 0) + Number(it.qty);
    });
  });
  return qty;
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
  if (payload.sales.length !== payload.expectedCount) {
    throw new Error('Se esperaban ' + payload.expectedCount + ' ventas, hay ' + payload.sales.length);
  }
  const grand = payload.sales.reduce((n, s) => n + s.total, 0);
  if (grand !== payload.expectedTotal) {
    throw new Error('El total de las ' + payload.expectedCount + ' no es ' + payload.expectedTotal + ': ' + grand);
  }

  const byFolio = indexCatchup(catchup);
  const dayCount = existingSuffixByDay(catchup);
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
  const qty = qtyBySku(payload.sales);
  console.log('Dry-run. No se escribió Mongo.');
  console.log('Ventas en el lote: ' + payload.expectedCount + '. Total $' + payload.expectedTotal.toLocaleString('en-US') + '.');
  console.log('Inventario a descontar (Culiacán): Perla ' + (qty['waxtard-blanco-perla'] || 0) +
    ', Extra Anclaje ' + (qty['waxtard-extra-anclaje'] || 0) +
    ', Microconcreto Blanco ' + (qty['microconcreto-blanco-pulido'] || 0) +
    ', Microconcreto Aparente ' + (qty['cemento-plastico-concreto'] || 0) + '.');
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
  catchup.generatedAt = '2026-12-24';
  if (String(catchup.note || '').indexOf('64675–64698') === -1) {
    catchup.note += NOTE_APPEND;
  }
  fs.writeFileSync(CATCHUP, JSON.stringify(catchup, null, 2) + '\n');
  console.log('Catch-up local actualizado: +' + toAdd.length + ' notas. Versión ' + catchup.version + '. Mongo no se tocó.');
}

main();

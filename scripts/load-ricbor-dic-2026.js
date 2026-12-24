#!/usr/bin/env node
'use strict';

/**
 * Catch-up Ricbor 24 dic 2026.
 *
 * Parte 1: 13 entregas nuevas (24-nov a 18-dic), inventario Culiacán.
 * Parte 2: liquidar 7 notas POS de noviembre por folio, sin volver a
 * descontar inventario. POS-0315 y POS-0316 (Santa María / Guasave) no
 * se tocan. Las 4 filas pendientes de entrega no se suben.
 *
 *   node scripts/load-ricbor-dic-2026.js
 *   node scripts/load-ricbor-dic-2026.js --write-catchup
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const CATCHUP = path.join(ROOT, 'public/colaboradores/data/manual-sales-catchup.json');
const CLIENTS = path.join(ROOT, 'public/colaboradores/data/clients-import.json');

const RFC = 'CRI1103157P8';
const PRICE = 131.74;
const NOTE_SUFFIX =
  ' | 2026-12-24 Ricbor (CRI1103157P8): 13 entregas 24-nov a 18-dic (5,000 sacos, $658,700; 4,140 pagados $545,403.60 y 860 por cobrar $113,296.40) + liquidación de POS-0284/0286/0332/0333/0334/0368/0369. HDV→Culiacán, VIRRE/NOH→Los Mochis surtido Culiacán. Sin pendientes de entrega ni STAM/Guasave.';

const PRODUCT = {
  product: 'waxtard-blanco-perla',
  name: 'Waxtard Perla Premium S-35® (25KG)',
  code: 'FT-PR-001',
  unit: 'Pza'
};

const SITES = {
  hdv: {
    city: 'culiacan',
    storeName: 'Hacienda del Valle Culiacan',
    obra: 'Hacienda del Valle Culiacan'
  },
  virre: {
    city: 'mochis',
    storeName: 'Virreyes Mochis',
    obra: 'Virreyes Mochis'
  },
  noh: {
    city: 'mochis',
    storeName: 'Nuevo Horizonte Mochis',
    obra: 'Nuevo Horizonte Mochis'
  }
};

const NEW_DELIVERIES = [
  { invoice: 12919, reference: 'S35-HDV-005', site: 'hdv', delivered: '2026-11-24', time: '10:00:00', qty: 200, paid: '2026-12-08' },
  { invoice: 12920, reference: 'S35-HDV-005', site: 'hdv', delivered: '2026-11-24', time: '10:10:00', qty: 200, paid: '2026-12-08' },
  { invoice: 12928, reference: 'S35-VIRRE-006', site: 'virre', delivered: '2026-11-28', time: '10:00:00', qty: 800, paid: '2026-12-23', requisition: 'REQ-VR-48-104-106' },
  { invoice: 12921, reference: 'S35-VIRRE-005', site: 'virre', delivered: '2026-12-03', time: '10:00:00', qty: 400, paid: '2026-12-08', requisition: 'REQ-VR-46-188-190' },
  { invoice: 12924, reference: 'S35-VIRRE-006', site: 'virre', delivered: '2026-12-03', time: '10:10:00', qty: 400, paid: '2026-12-16', requisition: 'REQ-VR-48-104-106' },
  { invoice: 12929, reference: 'S35-VIRRE-007', site: 'virre', delivered: '2026-12-09', time: '10:00:00', qty: 800, paid: '2026-12-23' },
  { invoice: 12922, reference: 'S35-HDV-005', site: 'hdv', delivered: '2026-12-14', time: '10:00:00', qty: 200, paid: '2026-12-16' },
  { invoice: 12925, reference: 'S35-NOH-006', site: 'noh', delivered: '2026-12-14', time: '10:00:00', qty: 400, paid: '2026-12-16' },
  { invoice: 12930, reference: 'S35-VIRRE-007', site: 'virre', delivered: '2026-12-14', time: '10:10:00', qty: 400, paid: '2026-12-23' },
  { invoice: 12923, reference: 'S35-HDV-005', site: 'hdv', delivered: '2026-12-16', time: '10:00:00', qty: 140, paid: '2026-12-16' },
  { invoice: 12927, reference: 'S35-HDV-006', site: 'hdv', delivered: '2026-12-16', time: '10:10:00', qty: 200, paid: '2026-12-16' },
  { invoice: 12931, reference: 'S35-HDV-006', site: 'hdv', delivered: '2026-12-16', time: '10:20:00', qty: 60, paid: null },
  { invoice: 12926, reference: 'S35-HDV-006', site: 'hdv', delivered: '2026-12-18', time: '10:00:00', qty: 800, paid: null }
];

const NOV_SETTLEMENTS = [
  { folio: 'POS-0284', reference: 'S35-VIRRE-004', site: 'virre', delivered: '2026-11-10', qty: 200, paid: '2026-11-25', invoice: null },
  { folio: 'POS-0286', reference: 'S35-VIRRE-004', site: 'virre', delivered: '2026-11-11', qty: 800, paid: '2026-11-25', invoice: null },
  { folio: 'POS-0332', reference: 'S35-VIRRE-004', site: 'virre', delivered: '2026-11-17', qty: 200, paid: '2026-12-03', invoice: 12915 },
  { folio: 'POS-0333', reference: 'S35-HDV-004', site: 'hdv', delivered: '2026-11-18', qty: 200, paid: '2026-12-03', invoice: 12916 },
  { folio: 'POS-0334', reference: 'S35-VIRRE-005', site: 'virre', delivered: '2026-11-19', qty: 800, paid: '2026-11-30', invoice: 12870 },
  { folio: 'POS-0368', reference: 'S35-HDV-005', site: 'hdv', delivered: '2026-11-23', qty: 200, paid: '2026-12-08', invoice: 12917 },
  { folio: 'POS-0369', reference: 'S35-HDV-005', site: 'hdv', delivered: '2026-11-23', qty: 200, paid: '2026-12-08', invoice: 12918 }
];

const EXCLUDED_PENDING_DELIVERY = [
  { reference: 'S35-NOH-006', qty: 400 },
  { reference: 'S35-HDV-006', qty: 80 },
  { reference: 'S35-NOH-007', qty: 400 },
  { reference: 'S35-NOH-008', qty: 800 }
];

function money(qty) {
  return Math.round(qty * PRICE * 100) / 100;
}

function ricborClient(clients) {
  const hits = clients.filter((c) => String(c.rfc || '').toUpperCase() === RFC);
  if (hits.length !== 1) throw new Error('Cliente Ricbor ausente o duplicado: ' + hits.length);
  const c = hits[0];
  return {
    id: c.id,
    name: c.name,
    phone: c.phone || '',
    email: c.email || '',
    company: c.company || '',
    rfc: c.rfc,
    type: 'client'
  };
}

function observations(row, site, paid) {
  const bits = [
    'Construcciones Ricbor',
    row.reference,
    site.obra,
    row.qty + ' Waxtard blanco perla @ ' + PRICE
  ];
  if (row.requisition) bits.push(row.requisition);
  if (row.invoice) bits.push('Factura ' + row.invoice);
  bits.push(paid ? 'Pagado ' + paid : 'Por cobrar');
  return bits.join(' · ');
}

function buildSale(row, client, opts) {
  opts = opts || {};
  const site = SITES[row.site];
  const total = money(row.qty);
  const paid = !!row.paid;
  const createdAt = row.delivered + 'T' + (row.time || '10:00:00');
  const day = row.delivered;
  const pay = paid ? 'transferencia' : 'por_cobrar';
  const obs = observations(row, site, row.paid);
  const meta = {
    source: 'ricbor-catchup-2026-12-24',
    kind: 'receipt',
    receiptId: opts.receiptId,
    note: row.reference,
    observations: obs,
    year: Number(day.slice(0, 4)),
    month: Number(day.slice(5, 7)),
    day: Number(day.slice(8, 10)),
    city: site.city,
    stockCity: 'culiacan',
    inventoryApplied: opts.inventoryApplied === true,
    promoteLive: true,
    issuedAt: createdAt,
    branch: site.storeName,
    storeName: site.storeName,
    reference: row.reference,
    obra: site.obra,
    productLabelPanel: 'Estuco Interior/Exterior'
  };
  if (row.invoice) meta.invoiceFolio = row.invoice;
  if (row.requisition) meta.requisition = row.requisition;
  if (paid) {
    meta.paidAt = row.paid + 'T10:00:00';
    meta.collectedAt = row.paid + 'T10:00:00';
    meta.collectedPay = 'transferencia';
  }
  return {
    id: opts.id,
    folio: opts.folio,
    createdAt: createdAt,
    customer: client.name,
    clientId: client.id,
    client: client,
    paymentMethod: pay,
    payments: [{ method: pay, amount: total }],
    billing: 'facturado',
    items: [{
      product: PRODUCT.product,
      name: PRODUCT.name,
      code: PRODUCT.code,
      unit: PRODUCT.unit,
      price: PRICE,
      qty: row.qty,
      lineTotal: total
    }],
    total: total,
    observations: obs,
    user: 'import-historico',
    meta: meta,
    city: site.city
  };
}

function expectedTotals() {
  const paidQty = NEW_DELIVERIES.filter((r) => r.paid).reduce((n, r) => n + r.qty, 0);
  const pendingQty = NEW_DELIVERIES.filter((r) => !r.paid).reduce((n, r) => n + r.qty, 0);
  const paidAmt = NEW_DELIVERIES.filter((r) => r.paid).reduce((n, r) => n + money(r.qty), 0);
  const pendingAmt = NEW_DELIVERIES.filter((r) => !r.paid).reduce((n, r) => n + money(r.qty), 0);
  return {
    count: NEW_DELIVERIES.length,
    qty: paidQty + pendingQty,
    paidQty: paidQty,
    pendingQty: pendingQty,
    paidAmt: Math.round(paidAmt * 100) / 100,
    pendingAmt: Math.round(pendingAmt * 100) / 100,
    totalAmt: Math.round((paidAmt + pendingAmt) * 100) / 100
  };
}

function indexById(catchup) {
  const map = new Map();
  (catchup.items || []).forEach((sale) => {
    if (sale && sale.id) map.set(String(sale.id), sale);
  });
  return map;
}

function assertInvariants(catchup) {
  const totals = expectedTotals();
  if (totals.qty !== 5000) throw new Error('Sacos nuevos no suman 5000: ' + totals.qty);
  if (totals.paidQty !== 4140) throw new Error('Sacos pagados no suman 4140: ' + totals.paidQty);
  if (totals.pendingQty !== 860) throw new Error('Sacos por cobrar no suman 860: ' + totals.pendingQty);
  if (totals.paidAmt !== 545403.6) throw new Error('Monto pagado no es 545403.60: ' + totals.paidAmt);
  if (totals.pendingAmt !== 113296.4) throw new Error('Monto por cobrar no es 113296.40: ' + totals.pendingAmt);
  if (totals.totalAmt !== 658700) throw new Error('Monto total no es 658700: ' + totals.totalAmt);

  const ids = new Set();
  (catchup.items || []).forEach((sale) => {
    if (!sale || !sale.id) throw new Error('Venta sin id');
    if (ids.has(sale.id)) throw new Error('Id duplicado: ' + sale.id);
    ids.add(sale.id);
  });

  NEW_DELIVERIES.forEach((row) => {
    const id = 'sale-catchup-ricbor-' + row.invoice;
    if (!ids.has(id)) throw new Error('Falta entrega ' + id);
  });
  NOV_SETTLEMENTS.forEach((row) => {
    const id = 'sale-catchup-' + row.folio.toLowerCase();
    if (!ids.has(id)) throw new Error('Falta liquidación ' + id);
  });
  ['POS-0315', 'POS-0316'].forEach((folio) => {
    const hit = (catchup.items || []).some((s) => s && s.folio === folio);
    if (hit) throw new Error('No se debe tocar ' + folio);
  });
  EXCLUDED_PENDING_DELIVERY.forEach((row) => {
    const hit = (catchup.items || []).some((s) => {
      const meta = s && s.meta || {};
      return meta.reference === row.reference && Number((s.items && s.items[0] && s.items[0].qty) || 0) === row.qty &&
        String(meta.observations || s.observations || '').indexOf('Pendiente de entrega') >= 0;
    });
    if (hit) throw new Error('Se subió una fila pendiente de entrega: ' + row.reference + ' x' + row.qty);
  });
}

function main() {
  const args = process.argv.slice(2);
  if (args.indexOf('--apply') >= 0) {
    console.error('Este script no escribe Mongo. Usa el dry-run o --write-catchup.');
    process.exit(2);
  }
  const write = args.indexOf('--write-catchup') >= 0;
  const catchup = JSON.parse(fs.readFileSync(CATCHUP, 'utf8'));
  const clients = JSON.parse(fs.readFileSync(CLIENTS, 'utf8')).items;
  const client = ricborClient(clients);
  if (client.id !== 'c_50565f9bd6d8') {
    throw new Error('clientId Ricbor inesperado: ' + client.id);
  }

  const byId = indexById(catchup);
  const plan = [];

  NEW_DELIVERIES.forEach((row) => {
    const built = buildSale(row, client, {
      id: 'sale-catchup-ricbor-' + row.invoice,
      folio: 'RICBOR-' + row.invoice,
      receiptId: 'ricbor-' + row.invoice,
      inventoryApplied: false
    });
    if (byId.has(built.id)) {
      plan.push({ id: built.id, action: 'omitir', detail: 'ya existe' });
    } else {
      plan.push({ id: built.id, action: 'agregar', detail: built.folio + ' ' + built.city + ' x' + row.qty + ' $' + built.total, sale: built });
    }
  });

  NOV_SETTLEMENTS.forEach((row) => {
    const built = buildSale(row, client, {
      id: 'sale-catchup-' + row.folio.toLowerCase(),
      folio: row.folio,
      receiptId: row.folio,
      inventoryApplied: true
    });
    if (byId.has(built.id)) {
      plan.push({ id: built.id, action: 'omitir', detail: 'ya existe ' + row.folio });
    } else {
      plan.push({ id: built.id, action: 'agregar', detail: 'liquidar ' + row.folio + ' $' + built.total, sale: built });
    }
  });

  const totals = expectedTotals();
  console.log('Dry-run. No se escribió Mongo.');
  console.log('Nuevas entregas: ' + totals.count + ' · ' + totals.qty + ' sacos · $' + totals.totalAmt.toFixed(2));
  console.log('Pagadas: ' + totals.paidQty + ' sacos · $' + totals.paidAmt.toFixed(2));
  console.log('Por cobrar: ' + totals.pendingQty + ' sacos · $' + totals.pendingAmt.toFixed(2));
  plan.forEach((row) => console.log(row.action.padEnd(8) + ' ' + row.id + '  ' + row.detail));

  if (!write) {
    const add = plan.filter((r) => r.action === 'agregar').length;
    const skip = plan.filter((r) => r.action === 'omitir').length;
    console.log('Resumen: agregar ' + add + ', omitir ' + skip + '. Nada escrito.');
    return;
  }

  const toAdd = plan.filter((r) => r.action === 'agregar').map((r) => r.sale);
  toAdd.forEach((sale) => catchup.items.push(sale));
  if (toAdd.length) {
    catchup.version = Number(catchup.version || 0) + 1;
    catchup.generatedAt = '2026-12-24';
    if (String(catchup.note || '').indexOf('2026-12-24 Ricbor') < 0) {
      catchup.note = String(catchup.note || '') + NOTE_SUFFIX;
    }
    fs.writeFileSync(CATCHUP, JSON.stringify(catchup, null, 2) + '\n');
  }
  assertInvariants(catchup);
  console.log('Catch-up local actualizado: +' + toAdd.length + ' notas. Versión ' + catchup.version + '. Mongo no se tocó.');
}

if (require.main === module) {
  main();
}

module.exports = {
  NEW_DELIVERIES,
  NOV_SETTLEMENTS,
  EXCLUDED_PENDING_DELIVERY,
  expectedTotals,
  money,
  PRICE,
  RFC
};

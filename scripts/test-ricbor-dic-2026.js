#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const {
  NEW_DELIVERIES,
  NOV_SETTLEMENTS,
  EXCLUDED_PENDING_DELIVERY,
  expectedTotals,
  money,
  PRICE,
  RFC
} = require('./load-ricbor-dic-2026');

const CATCHUP = path.join(__dirname, '..', 'public/colaboradores/data/manual-sales-catchup.json');
const CLIENTS = path.join(__dirname, '..', 'public/colaboradores/data/clients-import.json');

function eq(a, b, msg) {
  if (a !== b) {
    console.error('FAIL', msg, '→', a, '!==', b);
    process.exit(1);
  }
}

const catchup = JSON.parse(fs.readFileSync(CATCHUP, 'utf8'));
const clients = JSON.parse(fs.readFileSync(CLIENTS, 'utf8')).items;
JSON.parse(fs.readFileSync(CATCHUP, 'utf8'));

eq(catchup.version, 48, 'versión del catch-up');
eq(clients.filter((c) => c.rfc === RFC).length, 1, 'un solo Ricbor en catálogo');
eq(clients.filter((c) => c.rfc === RFC)[0].id, 'c_50565f9bd6d8', 'clientId Ricbor');

const totals = expectedTotals();
eq(totals.qty, 5000, 'sacos nuevos');
eq(totals.paidAmt, 545403.6, 'monto pagado');
eq(totals.pendingAmt, 113296.4, 'monto por cobrar');
eq(money(200), 26348, '200×131.74');
eq(money(140), 18443.6, '140×131.74');
eq(money(60), 7904.4, '60×131.74');
eq(PRICE, 131.74, 'precio unitario');

const byId = {};
const byFolio = {};
catchup.items.forEach((s) => {
  if (byId[s.id]) {
    console.error('FAIL id duplicado', s.id);
    process.exit(1);
  }
  byId[s.id] = s;
  if (s.folio) byFolio[s.folio] = (byFolio[s.folio] || 0) + 1;
});

NEW_DELIVERIES.forEach((row) => {
  const s = byId['sale-catchup-ricbor-' + row.invoice];
  if (!s) {
    console.error('FAIL falta entrega factura', row.invoice);
    process.exit(1);
  }
  eq(s.clientId, 'c_50565f9bd6d8', 'clientId ' + s.id);
  eq(s.billing, 'facturado', 'facturado ' + s.id);
  eq(s.meta.promoteLive, true, 'promoteLive ' + s.id);
  eq(s.meta.inventoryApplied, false, 'inventoryApplied false ' + s.id);
  eq(s.meta.stockCity, 'culiacan', 'stockCity ' + s.id);
  eq(s.items[0].product, 'waxtard-blanco-perla', 'producto ' + s.id);
  eq(s.items[0].qty, row.qty, 'qty ' + s.id);
  eq(s.total, money(row.qty), 'total ' + s.id);
  eq(s.meta.invoiceFolio, row.invoice, 'factura ' + s.id);
  const expectPay = row.paid ? 'transferencia' : 'por_cobrar';
  eq(s.paymentMethod, expectPay, 'pago ' + s.id);
  const siteCity = row.site === 'hdv' ? 'culiacan' : 'mochis';
  eq(s.city, siteCity, 'ciudad ' + s.id);
});

NOV_SETTLEMENTS.forEach((row) => {
  const s = byId['sale-catchup-' + row.folio.toLowerCase()];
  if (!s) {
    console.error('FAIL falta liquidación', row.folio);
    process.exit(1);
  }
  eq(s.folio, row.folio, 'folio ' + row.folio);
  eq(s.paymentMethod, 'transferencia', 'liquidación ' + row.folio);
  eq(s.meta.inventoryApplied, true, 'no re-descontar ' + row.folio);
  eq(s.meta.promoteLive, true, 'promoteLive ' + row.folio);
  eq(s.billing, 'facturado', 'facturado ' + row.folio);
  if (row.invoice) eq(s.meta.invoiceFolio, row.invoice, 'factura ' + row.folio);
});

eq(!!byFolio['POS-0315'], false, 'no tocar POS-0315');
eq(!!byFolio['POS-0316'], false, 'no tocar POS-0316');

EXCLUDED_PENDING_DELIVERY.forEach((row) => {
  const hit = catchup.items.some((s) => {
    const obs = String((s.meta && s.meta.observations) || s.observations || '');
    return (s.meta && s.meta.reference) === row.reference &&
      s.items && s.items[0] && s.items[0].qty === row.qty &&
      obs.indexOf('Pendiente de entrega') >= 0;
  });
  eq(hit, false, 'no subir pendiente de entrega ' + row.reference + ' x' + row.qty);
});

const paidNew = NEW_DELIVERIES.filter((r) => r.paid).reduce((n, r) => n + money(r.qty), 0);
const pendingNew = NEW_DELIVERIES.filter((r) => !r.paid).reduce((n, r) => n + money(r.qty), 0);
eq(Math.round(paidNew * 100) / 100, 545403.6, 'suma pagadas');
eq(Math.round(pendingNew * 100) / 100, 113296.4, 'suma por cobrar');

console.log('OK ricbor catch-up v' + catchup.version + ': 13 entregas + 7 liquidaciones.');

#!/usr/bin/env node
'use strict';

/**
 * Regresión: dos líneas del mismo SKU (1000 + 97) no deben cargarse
 * las dos al primer renglón al surtir.
 */
function remaining(line) {
  return Math.max(0, (Number(line.prepaidQty) || 0) - (Number(line.deliveredQty) || 0));
}
function excess(line) {
  return Math.max(0, (Number(line.deliveredQty) || 0) - (Number(line.prepaidQty) || 0));
}
function itemIndexForLine(sale, lineIdx) {
  const ff = sale.meta.fulfillment;
  const line = ff.lines[lineIdx];
  const claimed = {};
  for (let i = 0; i < lineIdx; i++) {
    const ln = ff.lines[i];
    for (let j = 0; j < sale.items.length; j++) {
      if (claimed[j]) continue;
      if (sale.items[j].product === ln.product) {
        claimed[j] = true;
        break;
      }
    }
  }
  for (let j = 0; j < sale.items.length; j++) {
    if (claimed[j]) continue;
    if (sale.items[j].product === line.product) return j;
  }
  return -1;
}

function eq(a, b, msg) {
  if (a !== b) {
    console.error('FAIL', msg, '→', a, '!==', b);
    process.exit(1);
  }
}

const sale = {
  items: [
    { product: 'waxtard-blanco-perla', qty: 1000, price: 175 },
    { product: 'waxtard-blanco-perla', qty: 97, price: 0 }
  ],
  meta: {
    kind: 'precompra',
    fulfillment: {
      lines: [
        { product: 'waxtard-blanco-perla', prepaidQty: 1000, deliveredQty: 0 },
        { product: 'waxtard-blanco-perla', prepaidQty: 97, deliveredQty: 0 }
      ]
    }
  }
};

eq(itemIndexForLine(sale, 0), 0, 'línea 0 → ítem 0');
eq(itemIndexForLine(sale, 1), 1, 'línea 1 → ítem 1 (no la primera)');

sale.meta.fulfillment.lines[0].deliveredQty = 1097;
eq(excess(sale.meta.fulfillment.lines[0]), 97, 'excedente 1097/1000');
eq(remaining(sale.meta.fulfillment.lines[0]), 0, 'sin pendiente en la 1000');
eq(remaining(sale.meta.fulfillment.lines[1]), 97, 'pendiente 0/97');
eq(excess(sale.meta.fulfillment.lines[1]), 0, 'la 97 no está excedida');

console.log('OK precompra líneas duplicadas y excedente 1097/1000 + 0/97');

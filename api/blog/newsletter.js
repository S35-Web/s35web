'use strict';

const https = require('https');
const { parseBody } = require('../_lib/blog');
const { getDb } = require('../_lib/mongo');

function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
}

function mailchimpRequest(dc, listId, apiKey, payload) {
  const body = JSON.stringify(payload);
  const auth = Buffer.from('any:' + apiKey).toString('base64');
  return new Promise(function (resolve, reject) {
    const req = https.request({
      hostname: dc + '.api.mailchimp.com',
      path: '/3.0/lists/' + encodeURIComponent(listId) + '/members',
      method: 'POST',
      headers: {
        Authorization: 'Basic ' + auth,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body),
      },
    }, function (res) {
      let data = '';
      res.on('data', function (c) { data += c; });
      res.on('end', function () {
        let json = {};
        try { json = JSON.parse(data || '{}'); } catch (_) { json = {}; }
        resolve({ status: res.statusCode, json: json });
      });
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'Method Not Allowed' });
    return;
  }
  try {
    const body = parseBody(req);
    const email = String(body.email || '').trim().toLowerCase();
    if (!isEmail(email)) {
      res.status(400).json({ ok: false, error: 'Escriba un correo válido.' });
      return;
    }

    let stored = false;
    try {
      const db = await getDb();
      await db.collection('blog_subscribers').createIndex({ email: 1 }, { unique: true });
      await db.collection('blog_subscribers').updateOne(
        { email: email },
        {
          $set: { email: email, source: body.source || 'blog', updatedAt: new Date() },
          $setOnInsert: { createdAt: new Date() },
        },
        { upsert: true }
      );
      stored = true;
    } catch (dbErr) {
      console.error('blog subscriber mongo', dbErr);
    }

    const apiKey = String(process.env.MAILCHIMP_API_KEY || '').trim();
    const audience = String(process.env.MAILCHIMP_AUDIENCE_ID || process.env.MAILCHIMP_LIST_ID || '').trim();
    if (!apiKey || !audience) {
      if (!stored) {
        res.status(503).json({
          ok: false,
          error: 'No se pudo guardar el correo. Intente más tarde o escríbanos por WhatsApp.',
        });
        return;
      }
      res.status(200).json({
        ok: true,
        configured: false,
        message: 'Recibimos su correo. El boletín de Mailchimp se activará cuando el equipo configure la audiencia.',
      });
      return;
    }

    const dc = apiKey.split('-').pop();
    if (!dc || dc === apiKey) {
      if (!stored) {
        res.status(503).json({
          ok: false,
          error: 'No se pudo completar la suscripción. Intente más tarde.',
        });
        return;
      }
      res.status(200).json({
        ok: true,
        configured: false,
        message: 'Recibimos su correo. Falta el datacenter en MAILCHIMP_API_KEY.',
      });
      return;
    }

    const mc = await mailchimpRequest(dc, audience, apiKey, {
      email_address: email,
      status: 'subscribed',
      tags: ['blog', 's-35'],
      language: 'es',
    });

    if (mc.status === 200 || mc.status === 201) {
      res.status(200).json({ ok: true, configured: true, message: 'Listo. Gracias por suscribirse al boletín S-35.' });
      return;
    }
    const title = mc.json && mc.json.title ? String(mc.json.title) : '';
    if (mc.status === 400 && /exists|member/i.test(title + JSON.stringify(mc.json))) {
      res.status(200).json({ ok: true, configured: true, message: 'Este correo ya está en el boletín. Gracias.' });
      return;
    }
    console.error('mailchimp', mc.status, mc.json);
    if (stored) {
      res.status(200).json({
        ok: true,
        configured: true,
        message: 'Recibimos su correo. Si no llega confirmación, escríbanos por WhatsApp.',
      });
      return;
    }
    res.status(502).json({
      ok: false,
      error: 'No se pudo completar la suscripción. Intente más tarde.',
    });
  } catch (err) {
    console.error('blog newsletter', err);
    res.status(500).json({ ok: false, error: 'No se pudo completar la suscripción. Intente más tarde.' });
  }
};

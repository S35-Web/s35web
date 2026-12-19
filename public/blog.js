(function () {
  function $(id) { return document.getElementById(id); }

  function fold(s) {
    return String(s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  function applyFilters() {
    var grid = $('blogGrid');
    if (!grid) return;
    var qEl = $('blogSearch');
    var none = $('blogNone');
    var q = qEl && qEl.value ? fold(qEl.value.trim()) : '';
    var on = document.querySelector('.bl-filter.is-on');
    var filter = on && on.getAttribute('data-filter') ? on.getAttribute('data-filter') : 'all';
    var cards = grid.querySelectorAll('.bl-card');
    var shown = 0;
    cards.forEach(function (card) {
      var title = fold(card.getAttribute('data-title') || '');
      var excerpt = fold(card.getAttribute('data-excerpt') || '');
      var category = fold(card.getAttribute('data-category') || '');
      var tags = fold(card.getAttribute('data-tags') || '');
      var matchQ = !q || title.indexOf(q) !== -1 || excerpt.indexOf(q) !== -1 || tags.indexOf(q) !== -1;
      var matchF = true;
      if (filter.indexOf('cat:') === 0) matchF = category === fold(filter.slice(4));
      else if (filter.indexOf('tag:') === 0) matchF = tags.split(',').indexOf(fold(filter.slice(4))) !== -1;
      var ok = matchQ && matchF;
      card.hidden = !ok;
      if (ok) shown += 1;
    });
    if (none) none.hidden = shown !== 0;
  }

  document.querySelectorAll('.bl-filter').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.querySelectorAll('.bl-filter').forEach(function (b) { b.classList.remove('is-on'); });
      btn.classList.add('is-on');
      applyFilters();
    });
  });

  var search = $('blogSearch');
  if (search) search.addEventListener('input', applyFilters);

  document.querySelectorAll('.bl-copy').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var url = btn.getAttribute('data-copy') || window.location.href;
      function done() {
        btn.textContent = 'Copiado';
        setTimeout(function () { btn.textContent = 'Copiar enlace'; }, 2200);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(done).catch(function () {
          window.prompt('Copie el enlace', url);
        });
      } else {
        window.prompt('Copie el enlace', url);
      }
    });
  });

  var form = $('blogNewsletter');
  if (form) {
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var emailEl = $('blogEmail');
      var status = $('blogNewsStatus');
      var email = emailEl && emailEl.value ? emailEl.value.trim() : '';
      if (!email || email.indexOf('@') < 1) {
        if (status) status.textContent = 'Escriba un correo válido.';
        return;
      }
      if (status) status.textContent = 'Enviando…';
      fetch('/api/blog/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email, source: 'blog' }),
      })
        .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, json: j }; }); })
        .then(function (res) {
          if (res.json && res.json.ok) {
            if (status) status.textContent = res.json.message || 'Listo. Gracias por suscribirse.';
            form.reset();
            return;
          }
          if (status) status.textContent = (res.json && res.json.error) || 'No se pudo completar la suscripción.';
        })
        .catch(function () {
          if (status) status.textContent = 'No se pudo completar la suscripción. Intente más tarde.';
        });
    });
  }
})();

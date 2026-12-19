(function () {
  var easeOk = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function qs(sel, root) { return (root || document).querySelector(sel); }
  function qsa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  qsa('[data-filter-group]').forEach(function (group) {
    var table = qs(group.getAttribute('data-filter-group'));
    if (!table) return;
    qsa('button', group).forEach(function (btn) {
      btn.addEventListener('click', function () {
        qsa('button', group).forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
        btn.setAttribute('aria-pressed', 'true');
        var cat = btn.getAttribute('data-cat');
        qsa('tbody tr', table).forEach(function (tr) {
          var show = cat === 'ALL' || tr.getAttribute('data-cat') === cat;
          tr.hidden = !show;
        });
      });
    });
  });

  var params = new URLSearchParams(window.location.search);
  var catParam = params.get('cat');
  if (catParam) {
    qsa('[data-filter-group]').forEach(function (group) {
      var btn = qs('button[data-cat="' + catParam + '"]', group);
      if (btn) btn.click();
    });
  }

  qsa('.ml-related-articles[data-material-slug]').forEach(function (box) {
    var slug = box.getAttribute('data-material-slug');
    var list = qs('.ml-related-articles-list', box);
    if (!slug || !list) return;
    fetch('/api/blog/posts?material=' + encodeURIComponent(slug))
      .then(function (r) { return r.json(); })
      .then(function (data) {
        var items = (data && data.items) || [];
        if (!items.length) return;
        list.hidden = false;
        list.innerHTML = items.slice(0, 6).map(function (p) {
          var href = '/laboratorio/articulos/' + encodeURIComponent(p.slug);
          return '<li><a href="' + href + '">' + (p.title || p.slug) + '</a></li>';
        }).join('');
      })
      .catch(function () {});
  });

  if (params.get('utm_source') === 'packaging') {
    var bar = qs('[data-packaging-banner]');
    if (bar) bar.hidden = false;
  }
  if (params.get('notice') === 'not-found') {
    var warn = qs('[data-not-found]');
    if (warn) warn.hidden = false;
  }

  var printBtn = qs('[data-print]');
  if (printBtn) {
    printBtn.addEventListener('click', function () { window.print(); });
  }

  if (!easeOk) {
    document.documentElement.classList.add('ml-reduced');
  }

  (function sheetMotion() {
    var sheet = qs('.ml-sheet--motion');
    if (!sheet || !easeOk) return;

    qsa('tbody', sheet).forEach(function (body) {
      qsa('tr', body).forEach(function (tr, i) {
        tr.style.setProperty('--i', String(Math.min(i, 10)));
      });
    });
    qsa('.ml-m-curve', sheet).forEach(function (el) {
      var len = 0;
      try { len = el.getTotalLength(); } catch (e) { return; }
      el.style.strokeDasharray = String(len);
      el.style.strokeDashoffset = String(len);
    });

    qsa('.ml-m-grain', sheet).forEach(function (el, i) {
      el.style.transitionDelay = (i * 0.12) + 's';
    });
    qsa('.ml-m-barfill', sheet).forEach(function (el, i) {
      el.style.transitionDelay = (i * 0.1) + 's';
    });
    qsa('.ml-about-step, .ml-about-split-col, .ml-about-trio-col, .ml-about-read-item', sheet).forEach(function (el) {
      var n = 0;
      var node = el.parentNode && el.parentNode.firstElementChild;
      while (node) {
        if (node === el) break;
        n += 1;
        node = node.nextElementSibling;
      }
      el.style.setProperty('--i', String(Math.min(n, 8)));
    });
    qsa('.ml-about-body .ml-prose p, .ml-about-note', sheet).forEach(function (el, i) {
      el.style.setProperty('--i', String(i % 4));
    });

    var motionTargets = qsa('.ml-sheet-mast, .ml-m-hair, .ml-sheet-row, .ml-sheet-end', sheet);

    function revealMotion(el) {
      el.classList.add('is-in');
      qsa('.ml-m-curve', el).forEach(function (curve) {
        curve.style.strokeDashoffset = '0';
      });
    }

    function inInitialView(el) {
      var rect = el.getBoundingClientRect();
      var vh = window.innerHeight || document.documentElement.clientHeight;
      return rect.bottom > 0 && rect.top < vh * 0.92;
    }

    motionTargets.forEach(function (el) {
      if (inInitialView(el)) revealMotion(el);
    });

    requestAnimationFrame(function () {
      sheet.classList.add('is-armed');
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          revealMotion(entry.target);
          io.unobserve(entry.target);
        });
      }, { threshold: 0.08, rootMargin: '0px 0px -8% 0px' });

      motionTargets.forEach(function (el) {
        if (!el.classList.contains('is-in')) io.observe(el);
      });
    });
  })();
})();

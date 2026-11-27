
/* WCAG 3.1.1: język strony */
if (!document.documentElement.lang) document.documentElement.lang = 'pl';
/* ==========================================================================
   Router (hash) i obsługa zdarzeń globalnych.
   Adresy: #/artykul/<id> – jeden adres materiału niezależnie od miejsca wejścia.
   ========================================================================== */
KBR.app = (function () {
  const ui = KBR.ui, P = KBR.pages, I = KBR.icon;

  const routes = [
    [/^\/$/, P.home],
    [/^\/artykuly$/, P.articles],
    [/^\/artykul\/([\w-]+)$/, P.article, ['id']],
    [/^\/tematy\/([\w-]+)$/, P.topic, ['slug']],
    [/^\/magazyn$/, P.magazine],
    [/^\/tematy$/, P.topics],
    [/^\/autorzy$/, P.authors],
    [/^\/autor\/([\w-]+)$/, P.author, ['id']],
    [/^\/tag\/([\w-]+)$/, P.tag, ['slug']],
    [/^\/wyszukiwanie$/, P.search],
    [/^\/rejestracja$/, P.register],
    [/^\/rejestracja\/aktywacja$/, P.activate],
    [/^\/logowanie$/, P.login],
    [/^\/reset-hasla$/, P.resetRequest],
    [/^\/reset-hasla\/nowe$/, P.resetNew],
    [/^\/konto$/, function () { return P.redirect('#/konto/subskrypcja'); }],
    [/^\/konto\/subskrypcja$/, P.mySubscription],
    [/^\/konto\/dane$/, P.myData],
    [/^\/konto\/(platnosci|preferencje)$/, function () { return P.redirect('#/konto/subskrypcja'); }],
    [/^\/subskrypcja$/, P.plans],
    [/^\/zamowienie$/, P.order],
    [/^\/zamowienie\/status$/, P.orderStatus],
    [/^\/zamowienie\/podsumowanie$/, P.orderSummary],
    [/^\/platnosc$/, P.payment],
    [/^\/platnosc\/wynik$/, P.paymentResult],
    [/^\/strona\/([\w-]+)$/, P.info, ['slug']]
  ];

  /* Bieżący adres podstrony trzymamy w pamięci (cur), a pasek adresu aktualizujemy, gdy się da.
     W podglądzie projektu strona działa w ramce z innym adresem bazowym: zwykły link „#/…”
     prowadziłby poza prototyp, więc kliknięcia w takie linki obsługuje router (onLinkClick). */
  let cur = /^#\//.test(location.hash) ? location.hash : '#/';
  let rendered = null, synthetic = false;
  const stack = [];
  function setUrl(h, replace) {
    try {
      if (location.hash === h) return true;
      if (replace) history.replaceState(null, '', h); else location.hash = h;
      return location.hash === h;
    } catch (e) { return false; }
  }

  function parse() {
    const raw = cur.replace(/^#/, '') || '/';
    const qi = raw.indexOf('?');
    const path = (qi === -1 ? raw : raw.slice(0, qi)) || '/';
    const search = qi === -1 ? '' : raw.slice(qi);
    const query = {};
    new URLSearchParams(search).forEach(function (v, k) { query[k] = v; });
    return { path: path, search: search, query: query, params: {} };
  }

  let first = true, lastPath = null;
  function render() {
    const route = parse();
    let handler = P.notFound;
    for (const r of routes) {
      const m = route.path.match(r[0]);
      if (m) { handler = r[1]; (r[2] || []).forEach(function (k, i) { route.params[k] = m[i + 1]; }); break; }
    }
    let page;
    try { page = handler(route); } catch (e) { console.error(e); page = P.notFound(); }
    if (page.redirect) { cur = page.redirect; setUrl(cur, true); return render(); }
    rendered = cur;

    const act = document.activeElement;
    const keep = act && act !== document.body ? { id: act.id, href: act.getAttribute && act.getAttribute('href') } : null;

    document.getElementById('site-header').innerHTML = ui.header(route);
    const main = document.getElementById('main');
    main.innerHTML = page.html;
    document.title = page.title || 'Kozminski Business Review';
    if (page.mount) page.mount(main);
    ui.syncSaveButtons();

    const pathChanged = route.path !== lastPath;
    lastPath = route.path;
    if (!first && pathChanged) { window.scrollTo(0, 0); ui.focusMain(); }
    else if (!first && keep) {
      /* ta sama podstrona (np. zmiana filtra) – przywróć fokus na odpowiadający element */
      let el = keep.id ? document.getElementById(keep.id) : null;
      if (!el && keep.href) el = main.querySelector('[href="' + keep.href.replace(/"/g, '\\"') + '"]');
      if (el) el.focus({ preventScroll: true });
    }
    first = false;
  }

  function navigate(hash, opts) {
    opts = opts || {};
    if (!opts.back && hash !== cur) { stack.push(cur); if (stack.length > 50) stack.shift(); }
    cur = hash;
    /* Zwykły przypadek: zmiana adresu wywoła hashchange, a ten narysuje stronę (moduły poprzedniej strony – bramka, czytnik –
       sprzątają po sobie przed narysowaniem nowej). */
    if (!opts.replace && location.hash !== hash && setUrl(hash, false)) return;
    if (opts.replace) setUrl(hash, true);
    /* Adres się nie zmienił (podgląd w ramce, ta sama strona): najpierw sygnał dla modułów poprzedniej strony, potem rysowanie */
    synthetic = true; try { window.dispatchEvent(new Event('hashchange')); } finally { synthetic = false; }
    render();
  }
  /* Podmiana adresu bez nowej pozycji w historii (np. zakładki w bibliotece) */
  function replace(hash) { cur = hash; rendered = hash; setUrl(hash, true); }
  function back() { if (stack.length) navigate(stack.pop(), { back: true }); else navigate('#/'); }
  function onHashChange() {
    if (synthetic) return;
    const h = location.hash || '#/';
    if (h === rendered) return;
    if (!/^#\//.test(h)) return;
    cur = h; render();
  }
  /* Linki wewnętrzne „#/…” – nawigacja przez router, niezależnie od adresu bazowego ramki */
  function onLinkClick(e) {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
    const href = a.getAttribute('href');
    if (!/^#\//.test(href)) return;
    e.preventDefault();
    /* po obsłudze kliknięcia przez elementy (np. zapamiętanie miejsca powrotu, zamknięcie okna) */
    setTimeout(function () { if (!e.__kbrCancel) navigate(href); }, 0);
  }

  function currentHash() { return cur || '#/'; }
  function isAuthRoute(h) { return /^#\/(logowanie|rejestracja|reset-hasla)/.test(h); }

  /* ------------------------------------------------ Zapis w bibliotece */
  function toggleSave(id) {
    const m = KBR.content.get(id); if (!m) return;
    if (!KBR.auth.currentUser()) {
      const d = ui.modal('<span class="t-label">Moja biblioteka</span><h2 id="modal-title">Zapisz materiał, aby wrócić do niego później</h2>' +
        '<p>Zapisywanie w bibliotece wymaga <strong>bezpłatnego konta KBR</strong>. Po założeniu konta lub zalogowaniu wrócisz do tego materiału, a my zapiszemy go automatycznie.</p>' +
        '<div class="context-box"><img src="' + ui.img(m.image) + '" alt=""><div><span class="t-label">' + ui.esc(KBR.content.topic(m.topic).name) + '</span><strong>' + ui.esc(m.title) + '</strong></div></div>' +
        '<div class="btn-row"><a class="btn btn--primary" href="#/rejestracja" data-pending-save="' + m.id + '">Załóż bezpłatne konto</a><a class="btn btn--outline" href="#/logowanie" data-pending-save="' + m.id + '">Zaloguj się</a><button type="button" class="btn btn--ghost" data-close>Anuluj</button></div>');
      d.querySelectorAll('[data-pending-save]').forEach(function (a) {
        a.addEventListener('click', function () {
          KBR.flow.setPending({ type: 'save', id: m.id });
          KBR.flow.setReturn(isAuthRoute(currentHash()) ? '#/artykul/' + m.id : currentHash());
          d.close();
        });
      });
      return;
    }
    if (KBR.library.isSaved(id)) {
      KBR.library.remove(id);
      ui.toast('Usunięto z biblioteki: „' + ui.esc(m.title) + '”. <a href="#" data-action="undo-remove" data-id="' + id + '">Cofnij</a>');
    } else {
      KBR.library.save(id);
      ui.toast('Zapisano w bibliotece. <a href="#/konto/biblioteka">Przejdź do biblioteki</a>', { kind: 'success' });
    }
  }

  /* ------------------------------------------------ Obserwowanie tematu */
  function syncFollow(id) {
    const on = !!KBR.auth.currentUser() && KBR.follow.isFollowing(id);
    document.querySelectorAll('[data-action="toggle-follow"][data-id="' + id + '"]').forEach(function (b) {
      const compact = b.classList.contains('save-btn--compact');
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.innerHTML = KBR.icon(on ? 'bookmarkFill' : 'bookmark', compact ? 16 : 18) + '<span>' + (on ? (compact ? 'Obserwujesz' : 'Obserwujesz temat') : (compact ? 'Obserwuj' : 'Obserwuj cały temat')) + '</span>';
    });
  }
  function toggleFollow(id) {
    const t = KBR.content.topic(id); if (!t) return;
    if (!KBR.auth.currentUser()) {
      const d = ui.modal('<span class="t-label">Moja biblioteka</span><h2 id="modal-title">Obserwuj temat „' + ui.esc(t.name) + '”</h2>' +
        '<p>Obserwowanie tematów wymaga <strong>bezpłatnego konta KBR</strong>. Po założeniu konta lub zalogowaniu wrócisz tutaj, a temat trafi do zakładki „Obserwowane tematy” w Twojej bibliotece.</p>' +
        '<div class="btn-row"><a class="btn btn--primary" href="#/rejestracja" data-pending-follow>Załóż bezpłatne konto</a><a class="btn btn--outline" href="#/logowanie" data-pending-follow>Zaloguj się</a><button type="button" class="btn btn--ghost" data-close>Anuluj</button></div>');
      d.querySelectorAll('[data-pending-follow]').forEach(function (a) {
        a.addEventListener('click', function () {
          KBR.flow.setPending({ type: 'follow', id: id });
          KBR.flow.setReturn(isAuthRoute(currentHash()) ? '#/tematy/' + t.slug : currentHash());
          d.close();
        });
      });
      return;
    }
    const on = KBR.follow.toggle(id);
    syncFollow(id);
    ui.toast(on ? 'Obserwujesz temat „' + ui.esc(t.name) + '”. <a href="#/konto/biblioteka?zakladka=tematy">Przejdź do biblioteki</a>' : 'Nie obserwujesz już tematu „' + ui.esc(t.name) + '”.', on ? { kind: 'success' } : undefined);
  }

  function closeMenus(except) {
    document.querySelectorAll('[data-action="menu"][aria-expanded="true"]').forEach(function (b) {
      if (b === except) return;
      b.setAttribute('aria-expanded', 'false');
      const p = document.getElementById(b.getAttribute('aria-controls')); if (p) p.hidden = true;
    });
  }

  function onClick(e) {
    const t = e.target.closest('[data-action]');
    const drawer = document.querySelector('.mobile-drawer.is-open');
    if (drawer && !e.target.closest('.site-header')) { e.preventDefault(); e.__kbrCancel = true; const b = document.querySelector('[data-action="toggle-drawer"]'); drawer.classList.remove('is-open'); if (b) b.setAttribute('aria-expanded', 'false'); return; }
    if (window.matchMedia('(max-width: 1023px)').matches && document.querySelector('[data-action="menu"][aria-expanded="true"]') && !e.target.closest('.menu') && !e.target.closest('[data-action="toggle-drawer"]')) { e.preventDefault(); e.__kbrCancel = true; closeMenus(); return; }
    if (!t) { if (!e.target.closest('.menu__panel')) closeMenus(); return; }
    const a = t.dataset.action;
    switch (a) {
      case 'skip': e.preventDefault(); ui.focusMain(); break;
      case 'menu': {
        const open = t.getAttribute('aria-expanded') === 'true';
        closeMenus(t);
        /* Telefon: otwarcie profilu zamyka menu (hamburger) */
        if (drawer) { drawer.classList.remove('is-open'); const hb = document.querySelector('[data-action="toggle-drawer"]'); if (hb) hb.setAttribute('aria-expanded', 'false'); }
        t.setAttribute('aria-expanded', String(!open));
        const p = document.getElementById(t.getAttribute('aria-controls'));
        if (p) { p.hidden = open; if (!open) { const f = p.querySelector('a, button'); if (f && e.detail === 0) f.focus(); } }
        break;
      }
      case 'toggle-save': toggleSave(t.dataset.id); break;
      case 'toggle-follow': toggleFollow(t.dataset.id); break;
      case 'close-topbar': { KBR.storage.set('topbarClosed', true, 'session'); const tb = t.closest('.topbar'); if (tb) tb.remove(); break; }
      case 'remove-saved': {
        const m = KBR.content.get(t.dataset.id);
        KBR.library.remove(t.dataset.id); render();
        ui.toast('Usunięto z zapisanych: „' + ui.esc(m.title) + '”. <a href="#" data-action="undo-remove" data-id="' + m.id + '">Cofnij</a>');
        const next = document.querySelector('.lib-item a.t-title-card') || document.querySelector('#main h1');
        if (next) { next.setAttribute('tabindex', next.tagName === 'H1' ? '-1' : '0'); next.focus(); }
        break;
      }
      case 'undo-remove': e.preventDefault(); KBR.library.save(t.dataset.id); t.closest('.toast') && t.closest('.toast').remove(); ui.toast('Przywrócono w bibliotece.', { kind: 'success' }); if (/^#\/konto\/biblioteka/.test(currentHash())) render(); break;
      case 'logout': {
        KBR.auth.logout();
        closeMenus();
        if (/^#\/(konto|zamowienie|platnosc)/.test(currentHash())) navigate('#/'); else render();
        ui.toast('Wylogowano. Do zobaczenia!');
        break;
      }
      case 'auth-link': if (!isAuthRoute(currentHash())) KBR.flow.setReturn(currentHash()); break;
      case 'toggle-pw': {
        const inp = document.getElementById(t.dataset.target);
        const show = inp.type === 'password';
        inp.type = show ? 'text' : 'password';
        t.setAttribute('aria-pressed', String(show));
        t.innerHTML = I(show ? 'eyeOff' : 'eye', 18) + '<span>' + (show ? 'Ukryj' : 'Pokaż') + '</span><span class="visually-hidden"> hasło</span>';
        break;
      }
      case 'toggle-search':
      case 'toggle-drawer': {
        const el = document.getElementById(t.getAttribute('aria-controls'));
        const open = !el.classList.contains('is-open');
        if (open && el.id === 'mobile-drawer') closeMenus();
        el.classList.toggle('is-open', open); t.setAttribute('aria-expanded', String(open));
        if (open && el.id === 'mobile-drawer') { const fit = function () { if (!el.classList.contains('is-open')) return window.removeEventListener('resize', fit); el.style.setProperty('--drawer-max', Math.max(200, window.innerHeight - el.getBoundingClientRect().top) + 'px'); }; fit(); window.addEventListener('resize', fit); window.addEventListener('scroll', fit, { passive: true, once: true }); }
        if (open && a === 'toggle-search') el.querySelector('input').focus();
        break;
      }
      case 'drawer-sub': {
        const el = document.getElementById(t.getAttribute('aria-controls'));
        el.hidden = !el.hidden; t.setAttribute('aria-expanded', String(!el.hidden)); break;
      }
      case 'copy-link': {
        const done = function () { ui.toast('Skopiowano link do materiału.'); closeMenus(); };
        if (navigator.clipboard) navigator.clipboard.writeText(location.href).then(done, function () { ui.toast('Nie udało się skopiować. Adres: ' + ui.esc(location.href)); });
        else ui.toast('Adres materiału: ' + ui.esc(location.href));
        break;
      }
      case 'native-share': navigator.share({ title: document.title, url: location.href }).catch(function () {}); closeMenus(); break;
      case 'auto-renew': KBR.subscription.setAutoRenew(t.dataset.on === '1'); ui.toast(t.dataset.on === '1' ? 'Włączono automatyczne odnawianie (symulacja).' : 'Wyłączono automatyczne odnawianie (symulacja). Dostęp pozostaje aktywny do końca okresu.'); break;
      case 'cookies': ui.cookies(); break;
    }
  }

  async function onSubmit(e) {
    const form = e.target;
    if (form.dataset.form === 'search') {
      e.preventDefault();
      const q = form.querySelector('input[name="q"]').value.trim();
      navigate('#/wyszukiwanie' + (q ? '?q=' + encodeURIComponent(q) : ''));
    }
    if (form.dataset.form === 'newsletter') {
      e.preventDefault();
      const consent = form.querySelector('input[name="consent"]'), email = form.querySelector('input[name="email"]');
      const ok = KBR.forms.validate(form, [{ id: email.id, check: KBR.forms.v.email }, { id: consent.id, check: KBR.forms.v.checked('Zaznacz wymaganą zgodę, aby zapisać się do newslettera.') }]);
      if (!ok) return;
      await KBR.newsletter.subscribe(email.value);
      form.querySelector('.nl-status').innerHTML = '<p class="notice notice--success">' + I('checkCircle', 18) + '<span>Dziękujemy! Adres ' + ui.esc(email.value.trim()) + ' został zapisany (symulacja – e-mail potwierdzający nie został wysłany).</span></p>';
      email.value = ''; consent.checked = false;
    }
  }

  let inited = false;
  function init() {
    if (inited) return; inited = true;
    document.getElementById('site-footer').innerHTML = ui.footer();
    document.addEventListener('click', onClick);
    let hoverTimer = null;
    function setHoverMenu(li, open) {
      const b = li.querySelector('[data-action="menu"]'), p = b && document.getElementById(b.getAttribute('aria-controls'));
      if (!b || !p) return;
      if (open) closeMenus(b);
      b.setAttribute('aria-expanded', String(open)); p.hidden = !open;
    }
    document.addEventListener('mouseover', function (e) {
      const li = e.target.closest && e.target.closest('.mainnav__split');
      if (!li || !window.matchMedia('(hover: hover)').matches) return;
      clearTimeout(hoverTimer); setHoverMenu(li, true);
    });
    document.addEventListener('mouseout', function (e) {
      const li = e.target.closest && e.target.closest('.mainnav__split');
      if (!li || (e.relatedTarget && li.contains(e.relatedTarget))) return;
      clearTimeout(hoverTimer); hoverTimer = setTimeout(function () { setHoverMenu(li, false); }, 180);
    });
    document.addEventListener('submit', onSubmit);
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      const open = document.querySelector('[data-action="menu"][aria-expanded="true"]');
      if (open) { closeMenus(); open.focus(); }
    });
    window.addEventListener('hashchange', onHashChange);
    window.addEventListener('click', onLinkClick, true);
    KBR.bus.on('library:change', function () { ui.syncSaveButtons(); });
    KBR.bus.on('subscription:change', function () { if (!/^#\/(platnosc|zamowienie)/.test(currentHash())) render(); });
    KBR.demo.init();
    render();
  }

  return { init: init, render: render, navigate: navigate, replace: replace, back: back, hash: currentHash };
})();

document.addEventListener('DOMContentLoaded', KBR.app.init);

/* Nagłówek: duże logo na górze strony, kompaktowy pasek po przewinięciu */
(function () {
  const hdr = document.getElementById('site-header');
  if (!hdr) return;
  let compact = false, ticking = false;
  const update = function () {
    ticking = false;
    const y = window.scrollY;
    const next = compact ? y > 24 : y > 140;
    if (next !== compact) { compact = next; hdr.classList.toggle('is-compact', compact); }
  };
  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  update();
})();

/* Ikona przed tekstem w przycisku/linku: na hover przesuwa się w lewo (oznaczenie data-lead). */
(function () {
  function sig(n, dir) { while (n && n.nodeType === 3 && !n.textContent.trim()) n = n[dir]; return n; }
  function mark(root) {
    (root.querySelectorAll ? root : document).querySelectorAll('.btn > svg, .t-link > svg').forEach(function (s) {
      if (!sig(s.previousSibling, 'previousSibling') && sig(s.nextSibling, 'nextSibling')) s.setAttribute('data-lead', '');
    });
  }
  function start() { mark(document); new MutationObserver(function () { mark(document); }).observe(document.body, { childList: true, subtree: true }); }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();

/* Typografia PL: krótkie słowa (spójniki, przyimki) nie zostają na końcu linii – twarda spacja po nich. Działa na każdą treść, też z CMS. */
(function () {
  const RE = /(^|[\s(„"«\u00A0])(a|i|o|u|w|z|A|I|O|U|W|Z|do|na|od|po|za|ze|we|że|ku|to|by|iż|aż|bo|ni|Do|Na|Od|Po|Za|Ze|We|Że|Ku|To|By|Iż|Aż|Bo|Ni) (?=\S)/g;
  const SKIP = /^(SCRIPT|STYLE|TEXTAREA|INPUT|CODE|PRE|NOSCRIPT|svg)$/i;
  function fix(root) {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: function (n) {
      for (let p = n.parentNode; p && p !== root.parentNode; p = p.parentNode) { if (p.nodeType === 1 && (SKIP.test(p.nodeName) || p.isContentEditable)) return NodeFilter.FILTER_REJECT; }
      return / /.test(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT; } });
    let n; while ((n = w.nextNode())) { const v = n.nodeValue, r = v.replace(RE, '$1$2\u00A0').replace(RE, '$1$2\u00A0'); if (r !== v) n.nodeValue = r; }
  }
  let q = false;
  function run() { q = false; fix(document.body); }
  function start() { run(); new MutationObserver(function () { if (!q) { q = true; requestAnimationFrame(run); } }).observe(document.body, { childList: true, subtree: true }); }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();

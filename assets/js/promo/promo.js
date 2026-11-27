/* ==========================================================================
   Promocja KBR „Odkryj KBR bezpłatnie do końca roku” – dwa warianty.
   Ładowany wyłącznie przez strony promocji, po pages/*.js i demo/demo-panel.js, przed app.js.
   Rozszerza istniejące moduły (dostęp, strony, panel demo) bez zmiany ich działania na KBR-Beta.

   Zasady:
   - zalogowany użytkownik (nowe i istniejące konto) ma pełny dostęp do KBR online
     do 31.12.2026 r. – bez zakupu, danych płatniczych i checkboxa aktywującego,
   - modal promocyjny: tylko niezalogowani, tylko przy pierwszym wejściu, po zamknięciu nie wraca,
   - oferta pierwszego numeru drukowanego jest niezależna od dostępu cyfrowego:
       z-platnoscia  → zakup planu z drukiem, informacja przypisana do opłaconego zamówienia,
       bez-platnosci → zapis na powiadomienie (bez płatności, adresu dostawy, faktury i newslettera).
   Wszystko jest symulacją: nie wysyłamy wiadomości, nie pobieramy opłat, nie zapisujemy haseł ani kart.
   ========================================================================== */
(function () {
  const ui = KBR.ui, I = KBR.icon, esc = ui.esc, F = KBR.forms, S = KBR.storage, P = KBR.pages, C = KBR.content;
  const CFG = KBR.config.promo, V = CFG.variant, PAID = V === 'z-platnoscia';
  const FIRST_ISSUE_NOTE = 'Premierowy numer KBR dołączymy do Twojej pierwszej przesyłki, razem z drugim wydaniem magazynu.';
  const AUTH_RE = /^#\/(logowanie|rejestracja|reset-hasla)/;
  const now = function () { return new Date().toISOString(); };
  const norm = function (e) { return String(e || '').trim().toLowerCase(); };
  const hash = function () { return KBR.app.hash(); };

  /* ------------------------------------------------------------ Stan promocji */
  function running() { return !S.get('promo.simEnded', false) && new Date() <= new Date(CFG.until); }
  function hasAccess() { return !!KBR.auth.currentUser() && running(); }
  function activation(u) { u = u || KBR.auth.currentUser(); return u ? S.get('promo.access.' + u.id, null) : null; }
  function isPrintPlan(id) { const p = KBR.subscription.plan(id); return !!(p && p.print); }

  /* Aktywacja dostępu: automatycznie po rejestracji (aktywacja konta) lub zalogowaniu.
     Zapisujemy wariant, z którego użytkownik przyszedł – zostaje przypisany do konta. */
  KBR.bus.on('auth:change', function (u) {
    if (!u || !running() || u.pendingActivation) return;
    if (!S.get('promo.access.' + u.id, null)) S.set('promo.access.' + u.id, { activatedAt: now(), variant: V, until: CFG.until });
  });

  /* ------------------------------------------------------------ Dostęp do treści */
  const baseHas = KBR.subscription.has;
  /* Kupiony pakiet z datą startu w przyszłości (1.01.2027) nie daje jeszcze uprawnień – do tego czasu działa promocja */
  function scheduled() {
    const s = KBR.subscription.get();
    return !!(s && s.status === 'active' && new Date(s.startedAt) > new Date());
  }
  function realHas(ent) { return !scheduled() && baseHas(ent); }
  KBR.subscription.has = function (ent) {
    return realHas(ent) || (CFG.entitlements.indexOf(ent) !== -1 && hasAccess());
  };
  const realResolve = KBR.access.resolve;
  KBR.access.resolve = function (m, consume) {
    if (m.access === 'open' || realHas('content') || (m.issue && realHas('magazine-articles'))) return realResolve(m, consume);
    if (hasAccess()) return { full: true, kind: 'promo' };
    /* Gość przy materiale Premium w czasie promocji: wystarczy bezpłatne konto, więc bramka logowania zamiast zakupu */
    if (running() && m.access === 'premium') { const st = KBR.access.meterState(); return { full: false, kind: 'login-required', used: st.used, limit: st.limit }; }
    return realResolve(m, consume);
  };

  /* ------------------------------------------------------------ Modal promocyjny */
  /* Modal: prosta zasada – niezalogowany widzi go raz na wizytę (sesję przeglądarki).
     Po zamknięciu nie wraca do końca wizyty; przy kolejnej wizycie pokaże się znowu. */
  function modalAllowed() { return !S.get('promo.modalShown', false, 'session'); }

  function showModal(force) {
    if (KBR.auth.currentUser() || !running()) return;
    if (!force && (!modalAllowed() || AUTH_RE.test(hash()))) return;
    if (document.querySelector('dialog.modal--promo')) return;
    const d = ui.modal(
      /* Lewa kolumna: cena promocyjna */
      '<div class="promo-modal__aside" aria-hidden="true">' +
        '<p class="promo-modal__price"><span class="promo-modal__zero">0&nbsp;zł</span><span class="promo-modal__until">do 31 grudnia 2026</span></p>' +
      '</div>' +
      '<div class="promo-modal__main">' +
        '<p class="promo-modal__kicker">Oferta na start</p>' +
        '<h2 id="modal-title">Odkryj KBR bezpłatnie do końca roku</h2>' +
        '<p id="promo-modal-desc">Załóż bezpłatne konto i korzystaj z pełnego dostępu do KBR online do 31 grudnia 2026 r.</p>' +
        '<a class="btn btn--primary promo-modal__cta" href="#/rejestracja" data-promo-go>Załóż konto i czytaj' + I('chevRight', 16, 'stroke-width="2"') + '</a>' +
        '<p class="promo-modal__alt">Masz już konto? <a class="link" href="#/logowanie" data-promo-go>Zaloguj się</a></p>' +
      '</div>', { focus: '.promo-modal__cta' });
    d.classList.add('modal--promo');
    d.setAttribute('aria-describedby', 'promo-modal-desc');
    /* Po zamknięciu (X, Esc, tło, CTA) nie pokazujemy go ponownie */
    S.set('promo.modalShown', true, 'session');
    d.querySelectorAll('[data-promo-go]').forEach(function (a) {
      a.addEventListener('click', function () {
        /* Powrót po rejestracji / logowaniu do treści, przy której otwarto modal */
        if (!AUTH_RE.test(hash())) KBR.flow.setReturn(hash());
        d.close();
      });
    });
  }

  /* ------------------------------------------------------------ Rejestracja */
  const realRegister = P.register;
  function notifyContext(r, text) {
    const i = r.html.indexOf('<p class="intro">'); if (i === -1) return;
    const j = r.html.indexOf('</p>', i) + 4;
    r.html = r.html.slice(0, j) + '<div class="context-box" style="grid-template-columns:1fr"><div><span class="t-label">Powiadomienie o starcie sprzedaży</span><strong>' + text + '</strong></div></div>' + r.html.slice(j);
  }
  const realLogin = P.login;
  P.login = function (route) {
    const r = realLogin(route);
    if (r.html && !PAID && hasIntent()) notifyContext(r, 'Po zalogowaniu zapiszesz się na powiadomienie o starcie sprzedaży subskrypcji.');
    return r;
  };
  P.register = function (route) {
    const r = realRegister(route);
    if (r.html && !PAID && hasIntent()) { notifyContext(r, 'Po założeniu konta zapiszesz się na powiadomienie o starcie sprzedaży subskrypcji.'); return r; }
    if (r.html && running()) {
      const lead = '<p class="promo-lead">' + I('unlock', 20) + '<span>Załóż konto i czytaj KBR online bez ograniczeń – bezpłatnie do 31 grudnia 2026 r.</span></p>';
      r.html = r.html.replace('<h1 style="margin-top:16px">Załóż bezpłatne konto</h1>', '$&' + lead);
    }
    return r;
  };

  /* ------------------------------------------------------------ Artykuł: informacja o źródle dostępu */
  const realArticle = P.article;
  P.article = function (route) {
    const r = realArticle(route);
    const m = C.get(route.params.id);
    /* Gość przy materiale Premium: materiał nadal jest Premium – tylko dostęp do końca roku jest bezpłatny */
    if (r.html && m && m.access === 'premium' && running() && !KBR.auth.currentUser()) {
      r.html = r.html.replace('<h2 class="gate__title" id="gate-title">Ten materiał jest <strong>bezpłatny</strong>.</h2>', '<h2 class="gate__title" id="gate-title">To jest materiał <strong>Premium</strong>.</h2>');
      r.html = r.html.replace('<p class="gate__sub">Zaloguj się, aby czytać dalej.</p>', '<p class="gate__sub">Do 31 grudnia 2026 r. masz do niego bezpłatny dostęp – wystarczy się zalogować.</p>');
    }
    if (r.html && m && m.access === 'premium' && hasAccess() && !realHas('content')) {
      r.html = r.html.replace('<div class="prose', '<p class="unlock-note" style="margin-top:0;margin-bottom:16px">' + I('unlock', 16) + 'Materiał Premium – bezpłatny dostęp do 31 grudnia 2026 r.</p><div class="prose');
    }
    return r;
  };

  /* ------------------------------------------------------------ Zapisy na powiadomienie (wariant bez płatności) */
  KBR.promoNotify = {
    list: function () { return S.get('promo.notifications', []); },
    interest: function () { return S.get('promo.firstIssueInterest', []); },
    find: function (email) {
      const e = norm(email);
      return { notify: KBR.promoNotify.list().some(function (x) { return x.email === e; }), firstIssue: KBR.promoNotify.interest().some(function (x) { return x.email === e; }) };
    },
    /* Dwa osobne zapisy: chęć otrzymania powiadomienia i zainteresowanie pierwszym numerem drukowanym.
       Bez newslettera, płatności, subskrypcji, adresu dostawy i danych do faktury. */
    subscribe: async function (data) {
      await new Promise(function (r) { setTimeout(r, 350); });
      const e = norm(data.email), u = KBR.auth.currentUser();
      const rec = { email: e, at: now(), source: u ? 'konto' : 'gość', userId: u ? u.id : null, variant: V };
      const list = KBR.promoNotify.list().filter(function (x) { return x.email !== e; });
      list.unshift(rec); S.set('promo.notifications', list);
      if (data.firstIssue) {
        const il = KBR.promoNotify.interest().filter(function (x) { return x.email !== e; });
        il.unshift({ email: e, at: rec.at, source: rec.source, userId: rec.userId, variant: V }); S.set('promo.firstIssueInterest', il);
      }
      S.set('promo.notifyLast', { email: e, firstIssue: !!data.firstIssue }, 'session');
      return rec;
    }
  };

  function notifyDone(firstIssue) {
    return '<div class="notice notice--success" role="status">' + I('checkCircle', 20) + '<div><strong>Gotowe! Powiadomimy Cię, gdy ruszy sprzedaż subskrypcji.</strong>' +
      (firstIssue ? '<br>Zapisaliśmy również Twoje zainteresowanie pierwszym numerem drukowanym.' : '') + '</div></div>';
  }

  /* Zapis na powiadomienie (wariant bez płatności) – wyłącznie ze strony subskrypcji.
     Gość: przycisk prowadzi od razu do rejestracji (z informacją, po co), a po rejestracji
     lub logowaniu wraca na stronę subskrypcji, gdzie otwiera się okno zapisu.
     Zalogowany: przycisk od razu otwiera okno zapisu. */
  const INTENT = 'promo.notifyIntent';
  function hasIntent() { return !!S.get(INTENT, false, 'session'); }
  KBR.bus.on('auth:change', function (u) { if (!u) S.remove(INTENT, 'session'); });

  function openNotifyModal() {
    const u = KBR.auth.currentUser(); if (!u) return;
    const d = ui.modal('<span class="t-label">Subskrypcja KBR</span>' +
      '<h2 id="modal-title">Zapisz się na powiadomienie o starcie sprzedaży</h2>' +
      '<div data-notify-body><form id="notify-form" class="promo-notify" novalidate>' +
        '<p class="promo-notify__to">Gdy ruszy sprzedaż subskrypcji, wyślemy wiadomość na adres <strong>' + esc(u.email) + '</strong>.</p>' +
        '<p class="promo-notify__info" id="n-info">Zapis nie jest zamówieniem i nie zobowiązuje do zakupu.</p>' +
        '<p class="notice promo-notify__print">' + I('newspaper', 18) + '<span>Premierowy numer KBR wyślemy w pierwszej przesyłce po opłaceniu subskrypcji obejmującej druk.</span></p>' +
        '<div class="btn-row promo-notify__actions"><button class="btn btn--ghost" type="button" data-close>Nie teraz</button>' +
        '<button class="btn btn--primary" type="submit" aria-describedby="n-info">Zapisz się' + I('chevRight', 16, 'stroke-width="2"') + '</button></div>' +
      '</form></div>', { focus: '#notify-form [type="submit"]' });
    d.classList.add('modal--notify');
    const form = d.querySelector('#notify-form');
    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      const btn = form.querySelector('[type="submit"]'); F.busy(btn, true, 'Zapisywanie…');
      await KBR.promoNotify.subscribe({ email: u.email });
      d.querySelector('[data-notify-body]').innerHTML = notifyDone(false);
      d.querySelector('#modal-title').textContent = 'Zapisano na powiadomienie';
      d.querySelector('.modal__close').focus();
      d.addEventListener('close', function () { KBR.app.render(); }, { once: true });
    });
  }

  /* ------------------------------------------------------------ Oferta druku (wariant z płatnością) */
  function printOfferBox() {
    return '<div class="container"><section class="promo-offer" id="oferta-druk" aria-labelledby="h-promo-offer">' +
      '<div class="promo-offer__head"><span class="promo-offer__icon" aria-hidden="true">' + I('newspaper', 26) + '</span><div>' +
        '<h2 id="h-promo-offer">Wolisz czytać na papierze?</h2><p>Kup subskrypcję obejmującą druk, a do pierwszej przesyłki dołączymy bezpłatnie premierowy numer KBR.</p></div></div>' +
      '<div class="promo-offer__cta"><a class="btn btn--primary" href="#/subskrypcja?oferta=druk">Wybierz subskrypcję' + I('chevRight', 16, 'stroke-width="2"') + '</a></div>' +
      '</section></div>';
  }

  /* Strona pierwszego numeru magazynu (#/magazyn) */
  const realMagazine = P.magazine;
  P.magazine = function (route) {
    const r = realMagazine(route);
    const realSub = KBR.subscription.get(), subscribed = !!(realSub && realSub.status === 'active');
    const box = '';   // oferta druku nie jest już pokazywana na stronie magazynu (oba warianty)
    if (box) r.html = r.html.replace('<section class="mag-archive"', box + '<section class="mag-archive"');
    const mount = r.mount;
    r.mount = function (root) { if (mount) mount(root); };
    return r;
  };

  /* ------------------------------------------------------------ Wybór subskrypcji */
  const realPlans = P.plans;
  P.plans = function (route) {
    const r = realPlans(route);
    if (!r.html) return r;
    if (running() && !KBR.auth.currentUser()) {
      r.html = r.html.replace('</header>', '<p class="notice promo-plans-info">' + I('info', 18) + '<span>Do 31 grudnia 2026 r. czytasz KBR online bezpłatnie – wystarczy <a class="link" href="#/logowanie" data-action="auth-link">zalogować się</a> lub <a class="link" href="#/rejestracja" data-action="auth-link">założyć konto</a>.</span></p></header>');
    }
    if (PAID && new Date() < new Date(CFG.paidStart)) {
      r.html = r.html.replace(/(<p class="price-opt price-opt--month">[^<]*<\/p>)(<\/div>)/g, '$1<p class="price-opt price-opt--start">Start dostępu: ' + CFG.paidStartLabel + '</p>$2');
    }
    if (PAID) {
      /* Oferta pierwszego numeru – wyłącznie plany obejmujące druk */
      KBR.config.plans.filter(function (p) { return p.print; }).forEach(function (p) {
        const re = new RegExp('(aria-labelledby="plan-' + p.id + '"[\\s\\S]*?<div class="plan__ship">)');
        r.html = r.html.replace(re, '$1<p class="promo-ship">' + I('newspaper', 16) + '<span>4 wydania drukowane + premierowy numer KBR w pierwszej przesyłce.</span></p>');
      });
    } else {
      /* Sprzedaż jeszcze nie ruszyła: zamiast zakupu – zapis na powiadomienie */
      const u = KBR.auth.currentUser(), done = u && KBR.promoNotify.find(u.email).notify;
      r.html = r.html.replace(/<button type="button" class="btn btn--primary" data-action="select-plan" data-plan="[\w-]+">[\s\S]*?<\/button>/g,
        '<div class="plan__notify"><p>' + (done ? I('checkCircle', 16) + 'Zapisano na powiadomienie o starcie sprzedaży.' : 'Sprzedaż jeszcze nie ruszyła.') + '</p>' +
        (done ? '' : '<button type="button" class="btn btn--outline" data-notify-open>Zapisz się na powiadomienie' + I('chevRight', 16, 'stroke-width="2"') + '</button>') + '</div>');
      const mount = r.mount;
      r.mount = function (root) {
        if (mount) mount(root);
        root.querySelectorAll('[data-notify-open]').forEach(function (b) {
          b.addEventListener('click', function () {
            if (KBR.auth.currentUser()) { openNotifyModal(); return; }
            S.set(INTENT, true, 'session');
            KBR.flow.setReturn('#/subskrypcja');
            KBR.app.navigate('#/rejestracja');
          });
        });
        /* Powrót po rejestracji / logowaniu: od razu okno zapisu */
        if (KBR.auth.currentUser() && hasIntent()) {
          S.remove(INTENT, 'session');
          setTimeout(openNotifyModal, 300);
        }
      };
    }
    return r;
  };

  /* ------------------------------------------------------------ Zamówienie */
  function stripShipDate(html) {
    /* Terminy wysyłek w ofercie promocyjnej nie są ustalone – nie pokazujemy ich */
    const next = KBR.config.printShipping && KBR.config.printShipping.next;
    html = html.replace(/<dt>Najbliższa wysyłka[\s\S]*?<\/dd>/, '');
    if (next) html = html.split(' Najbliższa wysyłka: ' + esc(next) + '.').join('');
    return html;
  }
  const realOrder = P.order;
  P.order = function (route) {
    if (!PAID) return P.redirect('#/subskrypcja');   // w wariancie bez płatności nie uruchamiamy zakupu
    const r = realOrder(route);
    if (!r.html) return r;
    const d = KBR.checkout.get();
    r.html = stripShipDate(r.html);
    if (new Date() < new Date(CFG.paidStart)) r.html = r.html.replace('<dt>Start dostępu</dt><dd>Po potwierdzeniu płatności</dd>', '<dt>Start dostępu</dt><dd>' + CFG.paidStartLabel + '</dd>');
    if (d && isPrintPlan(d.planId)) {
      const note = '<p class="promo-ship promo-ship--summary">' + I('newspaper', 16) + '<span>' + FIRST_ISSUE_NOTE + '</span></p>';
      /* Podsumowanie w formularzu */
      r.html = r.html.replace(/(<div class="of-product">[\s\S]*?<\/b><\/div>)/, '$1' + note);
      /* Podsumowanie zamówienia (panel boczny) */
      const a = r.html.indexOf('<aside class="summary"');
      if (a !== -1) { const i = r.html.indexOf('<dl>', a); if (i !== -1) r.html = r.html.slice(0, i) + note + r.html.slice(i); }
    }
    return r;
  };

  /* Po udanej płatności (symulacja webhooka) przypisz do zamówienia informację o pierwszym numerze */
  const realHook = KBR.server.paymentWebhook;
  KBR.server.paymentWebhook = async function (payload) {
    const res = await realHook(payload);
    if (PAID && payload.paymentStatus === 'paid' && res && res.ok && !res.idempotent) {
      const all = S.get('server.orders', {}), o = all[payload.orderId];
      /* Start dostępu z pakietu: 1 stycznia 2027 r. (dla każdego pakietu); okres 12 miesięcy liczony od tej daty */
      if (o && o.status === 'paid' && new Date() < new Date(CFG.paidStart)) {
        const key = 'subscription.' + o.userId, sub = S.get(key, null);
        if (sub && sub.orderId === o.orderId) {
          const start = new Date(CFG.paidStart), until = new Date(start); until.setMonth(until.getMonth() + (o.months || 12)); until.setSeconds(until.getSeconds() - 1);   // do 31 grudnia 2027 r. włącznie
          sub.startedAt = start.toISOString(); sub.validUntil = until.toISOString(); S.set(key, sub);
          o.accessFrom = sub.startedAt; o.validUntil = sub.validUntil;
          KBR.bus.emit('subscription:change', sub);
        }
      }
      if (o && o.status === 'paid' && isPrintPlan(o.planId)) {
        o.firstIssue = { required: true, note: 'Dołączyć premierowy numer KBR (dodatkowy egzemplarz) do pierwszej przesyłki – razem z drugim wydaniem magazynu.', promo: V, assignedAt: now() };
        all[o.orderId] = o; S.set('server.orders', all);
      }
    }
    return res;
  };

  const realStatus = P.orderStatus;
  P.orderStatus = function (route) {
    const r = realStatus(route);
    const o = r.html && route.query.nr && KBR.orders.get(route.query.nr);
    if (o && o.status === 'paid' && o.accessFrom && new Date(o.accessFrom) > new Date()) {
      const pl = KBR.subscription.plan(o.planId);
      r.html = r.html.replace('<h1>Subskrypcja jest aktywna</h1>', '<h1>Subskrypcja jest opłacona</h1>');
      r.html = r.html.replace(/Pakiet <strong>[^<]*<\/strong> jest aktywny do <strong>[^<]*<\/strong>\./, 'Pakiet <strong>' + esc(pl ? pl.name : o.planId) + '</strong> będzie aktywny od <strong>' + ui.dateLong(o.accessFrom) + ' r.</strong> do <strong>' + ui.dateLong(o.validUntil) + ' r.</strong> Do 31 grudnia 2026 r. czytasz KBR online w ramach bezpłatnego dostępu.');
    }
    if (o && o.status === 'paid' && o.firstIssue) {
      r.html = r.html.replace('<div class="btn-row">', '<p class="notice promo-order-note">' + I('newspaper', 18) + '<span>' + FIRST_ISSUE_NOTE + '</span></p><div class="btn-row">');
    }
    return r;
  };

  /* ------------------------------------------------------------ Nagłówek: bez „Subskrybuj” po zapisie na powiadomienie */
  const realHeader = ui.header;
  ui.header = function (route) {
    let h = realHeader(route);
    const u = KBR.auth.currentUser();
    /* Bezpłatny dostęp = pakiet Cyfrowy: ta sama plakietka przy imieniu i opis w menu konta, od razu po zalogowaniu */
    const real = KBR.subscription.get();
    const realActive = real && real.status === 'active';
    if (u && hasAccess() && (!realActive || scheduled())) {
      const role = KBR.config.roles.cyfrowa, badge = '<span class="hdr-premium ' + role.cls + '">' + role.label + '</span>';
      if (realActive) {
        /* Kupiony pakiet startuje 1.01.2027 – do tego czasu plakietka bezpłatnego pakietu Cyfrowego */
        const pl = KBR.subscription.plan(real.planId);
        h = h.replace(/(<button type="button" class="hdr-link hdr-link--user"[\s\S]*?)<span class="hdr-premium[^"]*">[^<]*<\/span>/, '$1' + badge);
        h = h.replace(/Pakiet [^<]* – aktywny/, 'Pakiet Cyfrowy – bezpłatnie do 31 grudnia 2026 r.<br>Pakiet ' + esc(pl ? pl.name : '') + ' od ' + ui.dateLong(real.startedAt) + ' r.');
      } else {
        h = h.replace(/(<button type="button" class="hdr-link hdr-link--user"[\s\S]*?)(<span class="chev">)/, '$1' + badge + '$2');
        h = h.replace('Konto bez subskrypcji', 'Pakiet Cyfrowy – bezpłatnie do 31 grudnia 2026 r.');
      }
    }
    if (!PAID && u && KBR.promoNotify.find(u.email).notify) {
      h = h.replace(/<a class="btn btn--primary" href="#\/subskrypcja"><span class="btn-long">Subskrybuj<\/span>[\s\S]*?<\/a>/, '');
    }
    return h;
  };

  /* ------------------------------------------------------------ Moje konto */
  const realMySub = P.mySubscription;
  P.mySubscription = function (route) {
    const r = realMySub(route);
    if (!r.html || r.redirect) return r;
    const u = KBR.auth.currentUser();
    if (scheduled()) {
      const sub = KBR.subscription.get();
      r.html = r.html.replace(/(<h2 id="h-sub">Aktualny plan<\/h2>)<span class="status-pill status-pill--ok">[\s\S]*?<\/span>/, '$1<span class="status-pill status-pill--none">Od ' + ui.dateLong(sub.startedAt) + '</span>');
      r.html = r.html.replace('<h2 id="h-sub">Aktualny plan</h2>', '<h2 id="h-sub">Kupiony pakiet</h2>');
      r.html = r.html.replace('<dt>Aktywna od</dt>', '<dt>Start dostępu</dt>');
      r.html = r.html.replace(/<p class="sub">Masz pełny dostęp[^<]*<\/p>/, '<p class="sub">Pakiet zacznie działać ' + ui.dateLong(sub.startedAt) + ' r. Do tego czasu czytasz KBR online w ramach bezpłatnego dostępu.</p>');
    }
    if (u && hasAccess()) {
      const act = activation(u);
      r.html = r.html.replace(' Możesz czytać wyłącznie materiały otwarte.', '');
      r.html = r.html.replace('<h1>Moja subskrypcja</h1>', '$&<section class="panel" aria-labelledby="h-promo-acc" style="margin-top:24px"><div style="display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;align-items:center"><h2 id="h-promo-acc">Pakiet Cyfrowy – bezpłatnie</h2><span class="status-pill status-pill--ok">' + I('checkCircle', 16) + 'Aktywny</span></div>' +
        '<dl class="dl"><dt>Zakres</dt><dd>Pełen dostęp cyfrowy w dowolnym miejscu i na każdym urządzeniu</dd><dt>Dostęp ważny do</dt><dd>' + CFG.untilLabel + '</dd>' + (act ? '<dt>Aktywowano</dt><dd>' + ui.dateLong(act.activatedAt) + '</dd>' : '') + '</dl></section>');
    }
    /* Wariant bez płatności: informacja o zapisie na powiadomienie */
    const rec = !PAID && u && KBR.promoNotify.list().find(function (x) { return x.email === norm(u.email); });
    if (rec) {
      const panel = '<section class="panel" aria-labelledby="h-promo-notify" style="margin-top:24px"><div style="display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;align-items:center"><h2 id="h-promo-notify">Powiadomienie o starcie sprzedaży</h2><span class="status-pill status-pill--ok">' + I('checkCircle', 16) + 'Zapisano</span></div>' +
        '<p style="margin-top:8px">Wyślemy wiadomość, gdy ruszy sprzedaż subskrypcji. Zapis nie jest zamówieniem i nie zobowiązuje do zakupu.</p>' +
        '<dl class="dl"><dt>Adres e-mail</dt><dd>' + esc(rec.email) + '</dd><dt>Data zapisu</dt><dd>' + ui.dateLong(rec.at) + '</dd></dl></section>';
      const a = r.html.indexOf('aria-labelledby="h-promo-acc"');
      const at = a !== -1 ? r.html.indexOf('</section>', a) + 10 : r.html.indexOf('<h1>Moja subskrypcja</h1>') + 24;
      r.html = r.html.slice(0, at) + panel + r.html.slice(at);
      /* Po zapisie na powiadomienie nie pokazujemy sekcji „Status: Brak subskrypcji” */
      r.html = r.html.replace(/<p class="sub">Na tym koncie nie ma aktywnej subskrypcji\.[^<]*<\/p>/, '');
      r.html = r.html.replace(/<section class="panel panel--tint" aria-labelledby="h-nosub">[\s\S]*?<\/section>/, '');
    }
    /* Najbliższa (pierwsza) przesyłka pakietu z drukiem: dopisek o premierowym numerze */
    if (KBR.subscription.orders().some(function (o) { return o.firstIssue && o.status === 'paid'; }) && r.html.indexOf('ship-hist__empty') !== -1) {
      r.html = r.html.replace(/(<span class="t-label">Najbliższa wysyłka<\/span><strong>[^<]*)(<\/strong>)/, '$1 + premierowy numer KBR (gratis)$2');
    }
    KBR.subscription.orders().filter(function (o) { return o.firstIssue; }).forEach(function (o) {
      const p = KBR.subscription.plan(o.planId);
      r.html = r.html.split(esc(o.orderId) + '</a></td><td>' + esc(p ? p.name : o.planId) + ', 12 mies.</td>').join(esc(o.orderId) + '</a></td><td>' + esc(p ? p.name : o.planId) + ', 12 mies.<br><span class="promo-tag">+ premierowy numer w pierwszej przesyłce</span></td>');
    });
    return r;
  };

  /* ------------------------------------------------------------ Narzędzia demo */
  function otherHref(v) {
    const base = CFG.pages[v].href;
    return /\.dc\.html$/.test(location.pathname) ? base + '.dc.html' : /\.html$/.test(location.pathname) ? base + '.html' : base;
  }
  function stateText() {
    const u = KBR.auth.currentUser();
    if (!running()) return 'Promocja zakończona (symulacja daty po 31.12.2026).';
    if (!u) return 'Gość – bezpłatny dostęp nieaktywny. ' + (modalAllowed() ? 'Modal pokaże się przy wejściu.' : 'Modal był już w tej wizycie – pokaże się przy następnej.');
    const a = activation(u);
    return 'Zalogowano: ' + esc(u.email) + ' – bezpłatny dostęp online aktywny do ' + CFG.untilLabel + (a ? ' (aktywowano ' + ui.dateTime(a.activatedAt) + ', wariant ' + esc(CFG.pages[a.variant].label) + ').' : '.');
  }
  function dataTable(head, rows) {
    if (!rows.length) return '<p class="promo-demo__empty">Brak zapisów.</p>';
    return '<div class="table-wrap"><table class="table promo-demo__table"><thead><tr>' + head.map(function (h) { return '<th scope="col">' + h + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
  }
  function dataView() {
    if (PAID) {
      const all = Object.values(S.get('server.orders', {})).filter(function (o) { return o.status === 'paid'; });
      return '<h4>Opłacone zamówienia</h4>' + dataTable(['Zamówienie', 'Pakiet', 'Premierowy numer'], all.map(function (o) {
        const p = KBR.subscription.plan(o.planId);
        return [esc(o.orderId), esc(p ? p.name : o.planId), o.firstIssue ? 'Premierowy numer w pierwszej przesyłce (gratis)' : '–'];
      }));
    }
    return '<h4>Powiadomienie o starcie sprzedaży</h4>' + dataTable(['E-mail', 'Źródło', 'Data'], KBR.promoNotify.list().map(function (x) { return [esc(x.email), esc(x.source), ui.dateTime(x.at)]; })) +
      '<p class="promo-demo__empty">Newsletter: ' + S.get('newsletter', []).length + ' adresów (zapis na powiadomienie nie dopisuje do newslettera).</p>';
  }
  function promoSection() {
    const other = PAID ? 'bez-platnosci' : 'z-platnoscia';
    return '<div class="promo-demo"><h3>Promocja – wariant ' + CFG.pages[V].label + '</h3><p class="demo__state" data-promo-state>' + stateText() + '</p>' +
      '<div class="demo__grid">' +
        '<button type="button" class="btn btn--primary" data-promo-demo="restart">Uruchom demonstrację od nowa</button>' +
        '<button type="button" class="btn btn--outline" data-promo-demo="existing">Istniejące konto – wyloguj i zaloguj przez modal</button>' +
        '<button type="button" class="btn btn--outline" data-promo-demo="visit">Symuluj nową wizytę</button>' +
        '<button type="button" class="btn btn--outline" data-promo-demo="logged">Zalogowany użytkownik (konto bez subskrypcji)</button>' +
        '<a class="btn btn--ghost" href="#/magazyn" data-close>Strona pierwszego numeru magazynu</a>' +
        '<a class="btn btn--ghost" href="' + otherHref(other) + '">Przejdź do wariantu ' + CFG.pages[other].label + I('chevRight', 16, 'stroke-width="2"') + '</a>' +
      '</div>' +
      '<label class="check" for="promo-sim-end" style="margin-top:12px"><input type="checkbox" id="promo-sim-end"' + (S.get('promo.simEnded', false) ? ' checked' : '') + '><span>Symuluj datę po 31 grudnia 2026 r. (koniec bezpłatnego dostępu)</span></label>' +
      '<p class="promo-demo__empty">Konto testowe: ' + esc(KBR.config.demoAccount.email) + ' – logowanie przyjmuje dowolne hasło. Dane tego wariantu są oddzielne od drugiego wariantu i od KBR-Beta.</p>' +
      '<div class="promo-demo__data" data-promo-data>' + dataView() + '</div></div>';
  }
  function restart() {
    KBR.resetDemo();
    KBR.app.navigate('#/');
    setTimeout(function () { showModal(); }, 80);
  }
  function augmentDemo(d) {
    const body = d.querySelector('.demo__body'); if (!body) return;
    body.insertAdjacentHTML('afterbegin', promoSection());
    const refresh = function () {
      d.querySelector('[data-promo-state]').innerHTML = stateText();
      d.querySelector('[data-promo-data]').innerHTML = dataView();
      const st = d.querySelector('#demo-state'); if (st) st.textContent = (KBR.auth.currentUser() ? 'Konto: ' + KBR.auth.currentUser().email : 'Gość (niezalogowany)');
    };
    d.addEventListener('click', function (e) {
      const b = e.target.closest('[data-promo-demo]'); if (!b) return;
      const a = b.dataset.promoDemo;
      if (a === 'restart') { d.close(); restart(); ui.toast('Demonstracja uruchomiona od nowa: gość, czyste dane wariantu.'); return; }
      if (a === 'existing') {
        const du = KBR.auth.demoSignIn(KBR.config.demoAccount); KBR.subscription.demoClear(); KBR.auth.logout();
        S.remove('promo.access.' + du.id);   // dostęp aktywuje się dopiero przy logowaniu
        S.remove('promo.modalShown', 'session');
        d.close(); KBR.app.navigate('#/'); setTimeout(function () { showModal(); }, 80);
        ui.toast('Konto ' + esc(KBR.config.demoAccount.email) + ' istnieje. Wybierz w modalu „Masz już konto? Zaloguj się”.', { timeout: 9000 });
        return;
      }
      if (a === 'visit') {
        S.remove('promo.modalShown', 'session');   // nowa wizyta = nowa sesja przeglądarki
        d.close(); KBR.app.navigate('#/'); setTimeout(function () { showModal(); }, 80);
        ui.toast(KBR.auth.currentUser() ? 'Nowa wizyta: zalogowany użytkownik nie widzi modala.' : 'Nowa wizyta: modal pokazuje się ponownie.');
        return;
      }
      if (a === 'logged') { KBR.auth.demoSignIn(KBR.config.demoAccount); KBR.subscription.demoClear(); ui.toast('Zalogowano jako ' + esc(KBR.config.demoAccount.email) + '. Bezpłatny dostęp online aktywny.', { kind: 'success' }); }
      refresh(); KBR.app.render();
    });
    d.querySelector('#promo-sim-end').addEventListener('change', function (e) {
      S.set('promo.simEnded', e.target.checked); refresh(); KBR.app.render();
      ui.toast(e.target.checked ? 'Symulacja: promocja zakończona – bezpłatny dostęp nieaktywny.' : 'Symulacja daty wyłączona – promocja trwa.');
    });
    /* Akcje oryginalnego panelu (np. przełączenie stanu) odświeżają też sekcję promocji */
    d.addEventListener('click', function (e) {
      const o = e.target.closest('[data-demo]'); if (!o) return;
      if (o.dataset.demo === 'reset') { setTimeout(function () { showModal(); }, 120); return; }
      setTimeout(function () { if (d.open) refresh(); }, 0);
    });
  }
  const realOpen = KBR.demo.open;
  KBR.demo.open = function () {
    realOpen();
    const d = document.querySelector('dialog.demo');
    if (d) { d.classList.add('demo--promo'); augmentDemo(d); }
  };
  KBR.demo.init = function () {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'demo-fab'; b.innerHTML = I('wrench', 16) + '<span class="lbl">Narzędzia demo</span>';
    b.addEventListener('click', KBR.demo.open);
    document.body.appendChild(b);
  };

  /* ------------------------------------------------------------ Start (po pierwszym renderze) */
  KBR.promo = {
    variant: V, running: running, hasAccess: hasAccess, showModal: showModal,
    /* Wywoływane przez stronę wariantu po KBR.app.init() */
    start: function () {
      document.documentElement.classList.add('kbr-promo', 'kbr-promo--' + V);
      setTimeout(function () { showModal(); }, 300);
    }
  };
})();

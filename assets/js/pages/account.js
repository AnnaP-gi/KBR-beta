/* Konto użytkownika: Moja biblioteka, Moja subskrypcja, Moje dane, Płatności, Preferencje. */
(function () {
  const ui = KBR.ui, C = KBR.content, I = KBR.icon, esc = ui.esc, F = KBR.forms;

  function guard(route) {
    if (KBR.auth.currentUser()) return null;
    KBR.flow.setReturn('#' + route.path + (route.search || ''));
    return KBR.pages.redirect('#/logowanie');
  }

  function shell(active, inner) {
    const u = KBR.auth.currentUser();
    const links = [['subskrypcja', 'Moja subskrypcja'], ['dane', 'Moje dane']];
    return '<div class="container account"><aside class="account-nav" aria-label="Konto">' +
      '<div class="who"><div><strong>' + esc(u.firstName || 'Czytelnik') + '</strong><span>' + esc(u.email) + '</span></div></div>' +
      '<nav aria-label="Sekcje konta">' + links.map(function (l) { return '<a href="#/konto/' + l[0] + '"' + (l[0] === active ? ' aria-current="page"' : '') + '>' + l[1] + (l[2] ? '<span class="count" style="font-size:12px;color:var(--c-muted)">' + l[2] + '</span>' : '') + '</a>'; }).join('') + '</nav>' +
      '<button type="button" class="btn btn--ghost logout" data-action="logout">' + I('logout', 18) + 'Wyloguj się</button></aside>' +
      '<div class="account-main">' + inner + '</div></div>';
  }

  function accessNote(m) {
    if (m.access !== 'premium') return '';
    return KBR.subscription.has('content')
      ? '<span class="unlock-note">' + I('unlock', 16) + 'Premium – pełny dostęp w ramach subskrypcji</span>'
      : '<span class="lock-note">' + I('lock', 16) + 'Premium – pełna treść po wykupieniu subskrypcji</span>';
  }

  function libItem(m, when, mode) {
    return '<li class="lib-item" data-lib-item="' + m.id + '">' + ui.media(m, { formatBadge: C.format(m.format).badge || null }) +
      '<div><a class="t-label" href="#/tematy/' + C.topic(m.topic).slug + '">' + esc(C.topic(m.topic).name) + '</a>' +
      '<h2 style="margin:0"><a class="t-title-card hover-title" href="' + ui.materialUrl(m) + '">' + esc(m.title) + '</a></h2>' +
      '<span class="t-meta">' + ui.metaLine(m) + '</span>' +
      (when ? '<p class="when">' + when + '</p>' : '') + accessNote(m) + '</div>' +
      '<div class="lib-item__actions"><a class="btn btn--blue" href="' + ui.materialUrl(m) + '">Otwórz' + I('chevRight', 16, 'stroke-width="2"') + '</a>' +
      (mode === 'saved'
        ? '<button type="button" class="btn btn--ghost" data-action="remove-saved" data-id="' + m.id + '" aria-label="Usuń z zapisanych: ' + esc(m.title) + '">' + I('close', 16) + 'Usuń</button>'
        : mode === 'topic' ? ui.saveButton(m, { compact: true }) : '') +
      '</div></li>';
  }

  KBR.pages.library = function (route) {
    const g = guard(route); if (g) return g;
    const tab = route.query.zakladka === 'ostatnio' ? 'recent' : route.query.zakladka === 'tematy' ? 'topics' : 'saved';
    const lib = KBR.library.get();
    const saved = lib.saved.map(function (s) { return { m: C.get(s.id), at: s.savedAt }; }).filter(function (x) { return x.m; });
    const recent = lib.recent.map(function (s) { return { m: C.get(s.id), at: s.readAt }; }).filter(function (x) { return x.m; });

    const savedPanel = saved.length
      ? '<ul class="lib-list">' + saved.map(function (x) { return libItem(x.m, 'Zapisano ' + ui.dateTime(x.at), 'saved'); }).join('') + '</ul>'
      : '<div class="empty">' + I('bookmark', 40) + '<h2>Nie masz jeszcze zapisanych materiałów</h2><p>Kliknij „Zapisz w bibliotece” przy artykule, studium przypadku lub podcaście, aby wrócić do niego później.</p><a class="btn btn--primary" href="#/artykuly">Przeglądaj artykuły' + I('chevRight', 16, 'stroke-width="2"') + '</a></div>';
    const recentPanel = recent.length
      ? '<ul class="lib-list">' + recent.map(function (x) { return libItem(x.m, 'Czytano ' + ui.dateTime(x.at), 'recent'); }).join('') + '</ul>'
      : '<div class="empty">' + I('clock', 40) + '<h2>Brak ostatnio czytanych materiałów</h2><p>Materiały, które otworzysz po zalogowaniu, pojawią się tutaj automatycznie.</p><a class="btn btn--primary" href="#/artykuly">Przeglądaj artykuły' + I('chevRight', 16, 'stroke-width="2"') + '</a></div>';

    const follows = KBR.follow.list().map(function (f) { return { t: C.topic(f.id), since: f.since }; }).filter(function (x) { return x.t; });
    const topicsPanel = follows.length
      ? '<p class="follow-intro"><a class="t-link" href="#/tematy">Przeglądaj wszystkie tematy' + I('chevRight', 14, 'stroke-width="2.25"') + '</a></p>' + follows.map(function (x) {
          const items = C.list({ topic: x.t.id });
          return '<section class="follow-group" aria-labelledby="fg-' + x.t.id + '"><div class="follow-group__head"><h2 id="fg-' + x.t.id + '"><a href="#/tematy/' + x.t.slug + '">' + esc(x.t.name) + '</a></h2>' +
            '<button type="button" class="save-btn save-btn--compact" data-action="toggle-follow" data-id="' + x.t.id + '" aria-pressed="true">' + I('bookmarkFill', 16) + '<span>Obserwujesz</span></button></div>' +
            '<ul class="lib-list">' + items.slice(0, 2).map(function (m) { return libItem(m, '', 'topic'); }).join('') + '</ul>' +
            (items.length > 2 ? '<a class="t-link follow-group__more" href="#/tematy/' + x.t.slug + '">Zobacz więcej (' + items.length + ')' + I('chevRight', 14, 'stroke-width="2.25"') + '</a>' : '') + '</section>';
        }).join('')
      : '<div class="empty">' + I('bookmark', 40) + '<h2>Nie obserwujesz jeszcze żadnego tematu</h2><p>Kliknij „Obserwuj temat” na stronie wybranego tematu, aby śledzić wszystkie jego materiały w tym miejscu.</p><a class="btn btn--primary" href="#/tematy">Przeglądaj tematy' + I('chevRight', 16, 'stroke-width="2"') + '</a></div>';

    const inner = '<h1>Moja biblioteka</h1><p class="sub">Zapisane materiały i historia czytania. Zapis materiału Premium nie odblokowuje jego treści – pełny dostęp daje subskrypcja.</p>' +
      '<div class="tabs" role="tablist" aria-label="Moja biblioteka">' +
        '<button type="button" role="tab" id="tab-saved" aria-controls="panel-saved" aria-selected="' + (tab === 'saved') + '" tabindex="' + (tab === 'saved' ? 0 : -1) + '" data-tab="zapisane">Zapisane <span class="count">' + saved.length + '</span></button>' +
        '<button type="button" role="tab" id="tab-recent" aria-controls="panel-recent" aria-selected="' + (tab === 'recent') + '" tabindex="' + (tab === 'recent' ? 0 : -1) + '" data-tab="ostatnio">Ostatnio czytane <span class="count">' + recent.length + '</span></button>' +
        '<button type="button" role="tab" id="tab-topics" aria-controls="panel-topics" aria-selected="' + (tab === 'topics') + '" tabindex="' + (tab === 'topics' ? 0 : -1) + '" data-tab="tematy">Obserwowane tematy <span class="count">' + follows.length + '</span></button></div>' +
      '<div role="tabpanel" id="panel-saved" aria-labelledby="tab-saved"' + (tab === 'saved' ? '' : ' hidden') + '>' + savedPanel + '</div>' +
      '<div role="tabpanel" id="panel-recent" aria-labelledby="tab-recent"' + (tab === 'recent' ? '' : ' hidden') + '>' + recentPanel + '</div>' +
      '<div role="tabpanel" id="panel-topics" aria-labelledby="tab-topics"' + (tab === 'topics' ? '' : ' hidden') + '>' + topicsPanel + '</div>';

    return { title: 'Moja biblioteka – KBR', html: shell('biblioteka', inner), mount: function (root) {
      const tabs = root.querySelectorAll('[role="tab"]');
      function select(t, focus) {
        tabs.forEach(function (x) { const on = x === t; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; root.querySelector('#' + x.getAttribute('aria-controls')).hidden = !on; });
        if (focus) t.focus();
        KBR.app.replace('#/konto/biblioteka' + (t.dataset.tab !== 'zapisane' ? '?zakladka=' + t.dataset.tab : ''));
      }
      tabs.forEach(function (t, i) {
        t.addEventListener('click', function () { select(t); });
        t.addEventListener('keydown', function (e) {
          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); select(tabs[(i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length], true); }
        });
      });
    } };
  };

  function benefitsPanel() {
    const u = KBR.auth.currentUser();
    return '<section class="panel" aria-labelledby="h-benefits"><h2 id="h-benefits">Korzyści Premium +</h2>' +
      '<ul class="benefits-list"><li>' + I('check', 18) + '<span><strong>Zniżki na szkolenia</strong> Akademii Leona Koźmińskiego – kod zniżkowy w wiadomości e-mail.</span></li>' +
      '<li>' + I('check', 18) + '<span><strong>Zaproszenia na wydarzenia</strong> organizowane przez Uczelnię – wysyłane e-mailem przed każdym wydarzeniem.</span></li></ul>' +
      '<div class="ship-next" style="margin-top:16px">' + I('mail', 22) + '<div><span class="t-label">Wiadomości wysyłamy na adres</span><strong>' + esc(u.email) + '</strong><span class="t-meta" style="font-weight:400">Adres konta (login). Dodaj nadawcę do zaufanych, aby wiadomości nie trafiały do spamu.</span></div></div>' +
      '<p class="hint" style="margin-top:16px">' + esc(KBR.config.benefits.details) + '</p></section>';
  }

  function shipWindow(iso) { const d = new Date(iso); return '1–7 ' + ['stycznia','lutego','marca','kwietnia','maja','czerwca','lipca','sierpnia','września','października','listopada','grudnia'][d.getMonth()] + ' ' + d.getFullYear(); }

  /* 3–7 dzień miesiąca wysyłki (marzec, czerwiec, wrzesień, grudzień): lista adresów zamknięta, link „Zmień adres” ukryty; od 8. dnia wraca dla kolejnego numeru */
  function addrLocked() { const n = new Date(); return [2, 5, 8, 11].indexOf(n.getMonth()) > -1 && n.getDate() >= 3 && n.getDate() <= 7; }

  function printPanel() {
    const sh = KBR.subscription.shipments(), addr = KBR.subscription.shippingAddress();
    return '<section class="panel" aria-labelledby="h-print"><h2 id="h-print">Drukowane wydanie magazynu</h2>' +
      '<div class="ship-next">' + I('mail', 22) + '<div><span class="t-label">Najbliższa wysyłka</span><strong>' + (sh.next ? shipWindow(sh.next.date) + ' · ' + esc(sh.next.issue) : '–') + '</strong>' +
      '<span class="t-meta" style="font-weight:400">' + (addr ? 'Na adres: ' + esc(addr.name) + ', ' + esc(addr.street) + ', ' + esc(addr.postal) + ' ' + esc(addr.city) : 'Brak adresu wysyłki') + (addrLocked() ? '' : ' · <a class="link" href="#/konto/dane">Zmień adres</a>') + '</span></div></div>' +
      '<h3 class="ship-hist__h">Historia wysyłek</h3>' +
      (sh.past.length
        ? '<div class="table-wrap"><table class="table"><thead><tr><th scope="col">Data wysyłki</th><th scope="col">Wydanie</th><th scope="col">Status</th></tr></thead><tbody>' +
          sh.past.map(function (x) { return '<tr><td>' + ui.dateLong(x.date) + '</td><td>' + esc(x.issue) + '</td><td><span class="status-pill status-pill--ok">Wysłano</span></td></tr>'; }).join('') + '</tbody></table></div>'
        : '<p class="ship-hist__empty">Nie wysłaliśmy jeszcze żadnego egzemplarza. Pierwszy numer otrzymasz z najbliższej wysyłki.</p>') +
      '<p class="hint ship-hist__note">' + esc(KBR.config.printShipping.details) + '</p></section>';
  }

  KBR.pages.mySubscription = function (route) {
    const g = guard(route); if (g) return g;
    const sub = KBR.subscription.get();
    const orders = KBR.subscription.orders();
    let inner = '<h1>Moja subskrypcja</h1>';
    if (sub && sub.status === 'active') {
      const p = KBR.subscription.plan(sub.planId), per = KBR.config.periods[sub.period];
      inner += '<p class="sub">' + ({ cyfrowa: 'Masz pełny dostęp do wszystkich artykułów i magazynu online.', prenumerata: 'Masz pełny dostęp do serwisu i otrzymujesz drukowane wydanie magazynu.', premium: 'Masz pełny dostęp do serwisu, drukowane wydanie magazynu oraz zniżki i zaproszenia Akademii Leona Koźmińskiego.' }[p.role] || '') + '</p>' +
        '<section class="panel" aria-labelledby="h-sub"><div style="display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;align-items:center"><h2 id="h-sub">Aktualny plan</h2><span class="status-pill status-pill--ok">' + I('checkCircle', 16) + 'Aktywna</span></div>' +
        '<p class="t-serif" style="font-size:36px;line-height:40px;margin-top:16px">' + esc(p.name) + '</p>' +
        '<dl class="dl"><dt>Źródło dostępu</dt><dd>Zakup indywidualny</dd><dt>Okres i płatność</dt><dd>12 miesięcy, płatność jednorazowa (' + ui.money(sub.amount) + ' brutto)</dd>' +
        '<dt>Aktywna od</dt><dd>' + ui.dateLong(sub.startedAt) + '</dd><dt>Dostęp ważny do</dt><dd>' + ui.dateLong(sub.validUntil) + '</dd>' +
        '<dt>Rola konta</dt><dd>' + esc((KBR.config.roles[p.role] || {}).label || '–') + '</dd><dt>Numer zamówienia</dt><dd>' + esc(sub.orderId) + '</dd><dt>Zakres</dt><dd>' + p.features.filter(function (x) { return x.included; }).map(function (x) { return esc(x.text); }).join('<br>') + '</dd></dl>' +
        '</section>' +
        docPanel(sub.orderId) +
        (p.print ? printPanel() : '');
    } else {
      inner += '<p class="sub">Na tym koncie nie ma aktywnej subskrypcji. Możesz czytać wyłącznie materiały otwarte.</p>' +
        '<section class="panel panel--tint" aria-labelledby="h-nosub"><div style="display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;align-items:center"><h2 id="h-nosub">Status</h2><span class="status-pill status-pill--none">Brak subskrypcji</span></div>' +
        '<p style="margin-top:12px">Subskrypcja odblokowuje wszystkie materiały Premium.</p>' +
        '<div class="btn-row" style="margin-top:16px"><a class="btn btn--primary" href="#/subskrypcja">Wybierz subskrypcję' + I('chevRight', 16, 'stroke-width="2"') + '</a></div></section>';
    }
    inner += ordersTable(orders);
    return { title: 'Moja subskrypcja – KBR', html: shell('subskrypcja', inner) };
  };

  function orderOf(id) { return KBR.orders && KBR.orders.get ? KBR.orders.get(id) : null; }

  function docPanel(orderId) {
    const ord = orderOf(orderId), inv = ord && ord.invoice;
    if (inv) return '<section class="panel" aria-labelledby="h-doc"><h2 id="h-doc">Dokument sprzedaży: faktura</h2><p style="margin-top:12px">Faktura na firmę <strong>' + esc(inv.company) + '</strong> (NIP ' + esc(inv.nip) + ') została wystawiona w Krajowym Systemie e-Faktur (KSeF). Znajdziesz ją w KSeF w kontekście NIP swojej firmy.</p>' +
      '</section>';
    return '<section class="panel" aria-labelledby="h-doc"><h2 id="h-doc">Dokument sprzedaży: paragon</h2><p style="margin-top:12px">Do tego zakupu wystawiliśmy paragon. Możesz go pobrać i zapisać jako PDF.</p>' +
      '<div class="btn-row" style="margin-top:16px"><button type="button" class="btn btn--outline btn--dl" data-receipt="' + esc(orderId) + '">' + I('download', 18) + 'Pobierz paragon</button></div>' +
      '</section>';
  }

  function docCell(o) {
    if (o.status !== 'paid') return '–';
    return o.invoice ? 'Faktura w KSeF' : '<button type="button" class="link" style="background:none;border:0;padding:0;font:inherit;cursor:pointer" data-receipt="' + esc(o.orderId) + '">Pobierz paragon</button>';
  }

  function openReceipt(orderId) {
    const o = orderOf(orderId); if (!o) return;
    const p = KBR.subscription.plan(o.planId), u = KBR.auth.currentUser() || {}, t = KBR.subscription.orderVat(o);
    const d = ui.dateTime(o.paidAt || o.submittedAt || o.createdAt);
    const w = window.open('', '_blank'); if (!w) return;
    w.document.write('<!DOCTYPE html><html lang="pl"><head><meta charset="utf-8"><title>Paragon ' + esc(o.orderId) + '</title>' +
      '<style>body{font:15px/1.5 "Noto Sans",system-ui,sans-serif;color:#030928;max-width:520px;margin:40px auto;padding:0 24px}h1{font:500 28px/1.2 "Noto Serif",serif;margin:0 0 4px}table{width:100%;border-collapse:collapse;margin:24px 0}td,th{text-align:left;padding:8px 0;border-bottom:1px solid #D9DBE3}th:last-child,td:last-child{text-align:right}.m{color:#4F5369}.t{font-weight:700;font-size:18px}@media print{.np{display:none}}</style></head><body>' +
      '<h1>Paragon</h1><p class="m">Nr ' + esc(o.orderId) + ' · ' + esc(d) + '</p>' +
      '<p><strong>Sprzedawca:</strong> Akademia Leona Koźmińskiego, ul. Jagiellońska 57/59, 03-301 Warszawa, NIP [do uzupełnienia]</p>' +
      '<p><strong>Nabywca:</strong> ' + esc((o.customer && o.customer.name) || u.firstName || '') + ', ' + esc((o.customer && o.customer.email) || u.email || '') + '</p>' +
      '<table><thead><tr><th>Pozycja</th><th>Netto</th><th>VAT ' + Math.round(t.rate * 100) + '%</th><th>Brutto</th></tr></thead><tbody><tr><td>Kozminski Business Review, pakiet ' + esc(p ? p.name : o.planId) + ', 12 miesięcy</td><td>' + ui.money(t.net) + '</td><td>' + ui.money(t.vat) + '</td><td>' + ui.money(t.gross) + '</td></tr></tbody>' +
      '<tfoot><tr><td class="t" colspan="3">Razem do zapłaty</td><td class="t">' + ui.money(t.gross) + '</td></tr></tfoot></table>' +
      '<p class="m">Stawka VAT: ' + Math.round(t.rate * 100) + '%. Płatność online przez operatora płatności.</p>' +
      '<p class="np"><button onclick="print()" style="height:44px;padding:0 20px;background:#A00332;color:#fff;border:0;font:inherit;font-weight:600;cursor:pointer">Zapisz jako PDF</button></p>' +
      '</body></html>');
    w.document.close();
  }

  if (!KBR._receiptBound) { KBR._receiptBound = true;
    document.addEventListener('click', function (e) { const b = e.target.closest && e.target.closest('[data-receipt]'); if (b) { e.preventDefault(); openReceipt(b.getAttribute('data-receipt')); } }); }

  function ordersTable(orders) {
    if (!orders.length) return '';
    const ST = {
      paid: '<span class="status-pill status-pill--ok">Opłacono</span>',
      awaiting_payment: '<span class="status-pill status-pill--none">Oczekuje na płatność</span>',
      review: '<span class="status-pill status-pill--warn">W weryfikacji</span>',
      failed: '<span class="status-pill status-pill--warn">Nieudana</span>',
      canceled: '<span class="status-pill status-pill--none">Anulowano</span>'
    };
    return '<section class="panel" aria-labelledby="h-orders"><h2 id="h-orders">Historia zamówień</h2><div class="table-wrap"><table class="table"><thead><tr><th scope="col">Data</th><th scope="col">Zamówienie</th><th scope="col">Pakiet</th><th scope="col">Kwota brutto</th><th scope="col">Status</th><th scope="col">Dokument</th></tr></thead><tbody>' +
      orders.map(function (o) {
        const p = KBR.subscription.plan(o.planId);
        return '<tr><td>' + ui.dateTime(o.createdAt) + '</td><td><a class="link" href="#/zamowienie/status?nr=' + encodeURIComponent(o.orderId) + '">' + esc(o.orderId) + '</a></td><td>' + esc(p ? p.name : o.planId) + ', 12 mies.</td><td>' + ui.money(o.amount) + '</td><td>' + (ST[o.status] || esc(o.status)) + '</td><td>' + docCell(o) + '</td></tr>';
      }).join('') + '</tbody></table></div></section>';
  }

  function shipPanel() {
    const addr = KBR.subscription.shippingAddress();
    const s = KBR.subscription.get(), p = s && s.status === 'active' && KBR.subscription.plan(s.planId);
    if (!addr && !(p && p.print)) return '';
    const v = addr || {};
    return '<form class="panel" id="ship-form" novalidate aria-labelledby="h-shipaddr"><h2 id="h-shipaddr">Adres wysyłki magazynu</h2>' +
      '<p style="margin-top:12px">Na ten adres wysyłamy drukowane wydanie kwartalnika w ramach planu ' + esc(p ? p.name : 'Drukowany') + '.</p>' +
      '<div class="field" style="margin-top:16px"><label for="sa-name">Imię i nazwisko odbiorcy</label><input class="input" id="sa-name" autocomplete="shipping name" value="' + esc(v.name || '') + '"></div>' +
      '<div class="field"><label for="sa-street">Ulica, numer domu i lokalu</label><input class="input" id="sa-street" autocomplete="shipping street-address" value="' + esc(v.street || '') + '"></div>' +
      '<div class="two-col"><div class="field"><label for="sa-postal">Kod pocztowy</label><input class="input" id="sa-postal" autocomplete="shipping postal-code" placeholder="00-000" value="' + esc(v.postal || '') + '"></div>' +
      '<div class="field"><label for="sa-city">Miejscowość</label><input class="input" id="sa-city" autocomplete="shipping address-level2" value="' + esc(v.city || '') + '"></div></div>' +
      '<div class="field"><label for="sa-phone">Telefon dla kuriera <span style="font-weight:400;color:var(--c-muted)">(opcjonalnie)</span></label><input class="input" id="sa-phone" type="tel" autocomplete="tel" value="' + esc(v.phone || '') + '"></div>' +
      '<p class="hint">Zmiana obowiązuje od najbliższej wysyłki.</p>' +
      '<div class="btn-row" style="margin-top:24px"><button class="btn btn--primary" type="submit">Zapisz adres</button><span role="status" class="t-meta" id="sa-status"></span></div></form>';
  }

  function invPanel() {
    /* Panel widoczny dopiero po pierwszym opłaconym zakupie z fakturą */
    const invOrders = KBR.subscription.orders().filter(function (o) { return o.status === 'paid' && o.invoice; });
    if (!invOrders.length) return '';
    const v = KBR.subscription.invoiceData() || {}, saved = !!KBR.subscription.invoiceData();
    return '<form class="panel" id="inv-form" novalidate aria-labelledby="h-inv"><h2 id="h-inv">Dane do faktur</h2>' +
      '<p style="margin-top:12px">' + (saved ? 'Te dane wypełnią się automatycznie w formularzu zamówienia, gdy wybierzesz fakturę na firmę.' : 'Zapisz dane firmy, aby przy kolejnym zamówieniu nie wpisywać ich ponownie.') + '</p>' +
      '<div class="field" style="margin-top:16px"><label for="iv-company">Nazwa firmy</label><input class="input" id="iv-company" autocomplete="organization" value="' + esc(v.company || '') + '"></div>' +
      '<div class="field"><label for="iv-nip">NIP</label><input class="input" id="iv-nip" inputmode="numeric" aria-describedby="iv-nip-hint" value="' + esc(v.nip || '') + '"><p class="hint" id="iv-nip-hint">10 cyfr, bez kresek.</p></div>' +
      '<div class="field"><label for="iv-street">Adres firmy</label><input class="input" id="iv-street" autocomplete="street-address" value="' + esc(v.street || '') + '"></div>' +
      '<div class="two-col"><div class="field"><label for="iv-postal">Kod pocztowy</label><input class="input" id="iv-postal" placeholder="00-000" autocomplete="postal-code" value="' + esc(v.postal || '') + '"></div>' +
      '<div class="field"><label for="iv-city">Miejscowość</label><input class="input" id="iv-city" autocomplete="address-level2" value="' + esc(v.city || '') + '"></div></div>' +
      '<p class="hint">Zmiana dotyczy kolejnych zamówień. Faktur już wystawionych nie zmienia.</p>' +
      '<div class="btn-row" style="margin-top:24px"><button class="btn btn--primary" type="submit">Zapisz dane do faktur</button>' + (saved ? '<button class="btn btn--ghost" type="button" data-inv-clear>Usuń zapisane dane</button>' : '') + '<span role="status" class="t-meta" id="iv-status"></span></div></form>';
  }

  KBR.pages.myData = function (route) {
    const g = guard(route); if (g) return g;
    const u = KBR.auth.currentUser();
    const inner = '<h1>Moje dane</h1><p class="sub">Dane osobowe, adres wysyłki, dane do faktur i ustawienia logowania.</p>' +
      '<form class="panel" id="profile-form" novalidate><h2>Dane osobowe</h2><div class="two-col" style="margin-top:16px">' +
      '<div class="field"><label for="pf-first">Imię</label><input class="input" id="pf-first" value="' + esc(u.firstName) + '" autocomplete="given-name"></div>' +
      '<div class="field"><label for="pf-last">Nazwisko <span style="font-weight:400;color:var(--c-muted)">(opcjonalnie)</span></label><input class="input" id="pf-last" value="' + esc(u.lastName || '') + '" autocomplete="family-name"></div></div>' +
      '<div class="field"><label for="pf-email">Adres e-mail (login)</label><input class="input" id="pf-email" value="' + esc(u.email) + '" readonly aria-describedby="pf-email-hint"><p class="hint" id="pf-email-hint">Aby zmienić adres e-mail, wyślij prośbę na adres <a class="link" href="mailto:prenumerata@kbr.edu.pl?subject=Zmiana%20adresu%20e-mail%20w%20koncie%20KBR">prenumerata@kbr.edu.pl</a>.<br>Skontaktujemy się z Tobą i zmienimy adres.</p></div>' +
      '<div class="btn-row" style="margin-top:24px"><button class="btn btn--primary" type="submit">Zapisz zmiany</button><span role="status" class="t-meta" id="pf-status"></span></div></form>' +
      shipPanel() + invPanel() +
      '<section class="panel" aria-labelledby="h-login"><h2 id="h-login">Ustawienia logowania</h2><p style="margin-top:12px">Hasło możesz zmienić przez procedurę odzyskania dostępu.</p><div class="btn-row" style="margin-top:16px"><a class="btn btn--outline" href="#/reset-hasla">Zmień hasło</a></div></section>';
    return { title: 'Moje dane – KBR', html: shell('dane', inner), mount: function (root) {
      const sf = root.querySelector('#ship-form');
      if (sf) sf.addEventListener('submit', function (e) {
        e.preventDefault();
        if (!F.validate(sf, [{ id: 'sa-name', check: F.v.required('imię i nazwisko odbiorcy') }, { id: 'sa-street', check: F.v.required('ulicę i numer') }, { id: 'sa-postal', check: F.v.postal }, { id: 'sa-city', check: F.v.required('miejscowość') }])) return;
        const val = function (id) { return root.querySelector('#' + id).value.trim(); };
        KBR.subscription.setShippingAddress({ name: val('sa-name'), street: val('sa-street'), postal: val('sa-postal'), city: val('sa-city'), phone: val('sa-phone') });
        root.querySelector('#sa-status').textContent = 'Zapisano adres wysyłki.';
      });
      const ivf = root.querySelector('#inv-form');
      if (ivf) {
        ivf.addEventListener('submit', function (e) {
          e.preventDefault();
          if (!F.validate(ivf, [{ id: 'iv-company', check: F.v.required('nazwę firmy') }, { id: 'iv-nip', check: F.v.nip }, { id: 'iv-street', check: F.v.required('adres firmy') }, { id: 'iv-postal', check: F.v.postal }, { id: 'iv-city', check: F.v.required('miejscowość') }])) return;
          const val = function (id) { return root.querySelector('#' + id).value.trim(); };
          KBR.subscription.setInvoiceData({ company: val('iv-company'), nip: val('iv-nip').replace(/[\s-]/g, ''), street: val('iv-street'), postal: val('iv-postal'), city: val('iv-city') });
          KBR.app.render();
          setTimeout(function () { const st = document.querySelector('#iv-status'); if (st) st.textContent = 'Zapisano dane do faktur.'; }, 0);
        });
        const clr = ivf.querySelector('[data-inv-clear]');
        if (clr) clr.addEventListener('click', function () { KBR.subscription.setInvoiceData(null); KBR.app.render(); ui.toast('Usunięto zapisane dane do faktur.'); });
      }
      const form = root.querySelector('#profile-form');
      form.addEventListener('submit', async function (e) {
        e.preventDefault();
        if (!F.validate(form, [{ id: 'pf-first', check: F.v.required('imię') }])) return;
        await KBR.auth.updateProfile({ firstName: form.querySelector('#pf-first').value.trim(), lastName: form.querySelector('#pf-last').value.trim() });
        root.querySelector('#pf-status').textContent = 'Zapisano zmiany.';
      });
    } };
  };

  KBR.pages.payments = function (route) {
    const g = guard(route); if (g) return g;
    const orders = KBR.subscription.orders();
    const inner = '<h1>Płatności i faktury</h1><p class="sub">Metoda płatności, rozliczenia i dokumenty.</p>' +
      '<section class="panel" aria-labelledby="h-method"><h2 id="h-method">Metoda płatności</h2><p style="margin-top:12px">Płatności obsługuje bramka operatora płatności podłączona do serwisu. Serwis KBR nie przechowuje danych kart. Każde zamówienie to jednorazowa płatność za 12 miesięcy, bez zapisanej metody płatności.</p></section>' +
      (orders.length ? ordersTable(orders) : '<section class="panel"><h2>Historia zamówień</h2><p style="margin-top:12px">Brak płatności na tym koncie.</p></section>') +
      '<section class="panel" aria-labelledby="h-docs"><h2 id="h-docs">Dokumenty</h2><p style="margin-top:12px">Do zakupu bez faktury wystawiamy paragon – pobierzesz go z historii zamówień. Faktura na firmę jest wystawiana w Krajowym Systemie e-Faktur (KSeF).</p></section>';
    return { title: 'Płatności i faktury – KBR', html: shell('platnosci', inner) };
  };

  KBR.pages.preferences = function (route) {
    const g = guard(route); if (g) return g;
    const u = KBR.auth.currentUser();
    const interests = u.interests || [];
    const inner = '<h1>Newslettery i preferencje</h1><p class="sub">Wybierz, jakie wiadomości chcesz otrzymywać i które tematy Cię interesują.</p>' +
      '<form class="panel" id="pref-form"><fieldset class="fieldset"><legend>Newslettery</legend>' +
      '<label class="check" for="pr-nl"><input type="checkbox" id="pr-nl"' + (u.consents.newsletter ? ' checked' : '') + '><span>Newsletter KBR</span></label>' +
      '<label class="check" for="pr-mk"><input type="checkbox" id="pr-mk"' + (u.consents.marketing ? ' checked' : '') + '><span>Oferta edukacyjna Akademii Leona Koźmińskiego</span></label></fieldset>' +
      '<fieldset class="fieldset" style="margin-top:24px"><legend>Interesujące mnie tematy</legend>' +
      KBR.data.topics.map(function (t) { return '<label class="check" for="pr-t-' + t.id + '"><input type="checkbox" id="pr-t-' + t.id + '" data-topic="' + t.id + '"' + (interests.indexOf(t.id) !== -1 ? ' checked' : '') + '><span>' + esc(t.name) + '</span></label>'; }).join('') + '</fieldset>' +
      '<div class="btn-row" style="margin-top:24px"><button class="btn btn--primary" type="submit">Zapisz preferencje</button><span role="status" class="t-meta" id="pr-status"></span></div></form>';
    return { title: 'Newslettery i preferencje – KBR', html: shell('preferencje', inner), mount: function (root) {
      const form = root.querySelector('#pref-form');
      form.addEventListener('submit', async function (e) {
        e.preventDefault();
        const u2 = KBR.auth.currentUser();
        await KBR.auth.updateProfile({ consents: Object.assign({}, u2.consents, { newsletter: form.querySelector('#pr-nl').checked, marketing: form.querySelector('#pr-mk').checked }),
          interests: Array.from(form.querySelectorAll('[data-topic]:checked')).map(function (x) { return x.dataset.topic; }) });
        root.querySelector('#pr-status').textContent = 'Zapisano preferencje.';
      });
    } };
  };
})();

/* ==========================================================================
   Promocja KBR „bezpłatnie do końca roku” – ustawienia wariantu.
   Ładowany WYŁĄCZNIE przez strony promocji (promocja-z-platnoscia, promocja-bez-platnosci),
   zaraz po config.js. Strona KBR-Beta tego pliku nie ładuje i działa bez zmian.
   Każdy wariant ma osobne dane demo (osobny prefiks w localStorage), więc oba można
   testować niezależnie, a reset jednego nie kasuje drugiego.
   ========================================================================== */
(function () {
  const variant = window.KBR_PROMO_VARIANT === 'bez-platnosci' ? 'bez-platnosci' : 'z-platnoscia';
  KBR.config.storagePrefix = 'kbr.promo.' + variant + '.v1.';
  KBR.config.promo = {
    variant: variant,
    /* Koniec bezpłatnego dostępu cyfrowego – z zasad promocji */
    until: '2026-12-31T23:59:59+01:00',
    untilLabel: '31 grudnia 2026 r.',
    pages: {
      'z-platnoscia': { label: 'z płatnością', href: 'promocja-z-platnoscia' },
      'bez-platnosci': { label: 'bez płatności', href: 'promocja-bez-platnosci' }
    },
    /* Uprawnienia cyfrowe objęte promocją (druk i korzyści Premium + nie są objęte) */
    entitlements: ['content', 'magazine-pdf', 'magazine-articles'],
    /* Wariant z płatnością: dostęp z zakupionego pakietu (każdego) zaczyna się 1 stycznia 2027 r. */
    paidStart: '2027-01-01T00:00:00+01:00',
    paidStartLabel: '1 stycznia 2027 r.'
  };
})();

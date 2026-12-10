(() => {
  'use strict';

  const ready = (fn) => {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn, { once: true });
    else fn();
  };

  const arrow = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 12h15m0 0-5.5-5.5M19 12l-5.5 5.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  ready(() => {
    const TT = window.TT;
    if (!TT) return;

    const byIds = (ids) => (ids || []).map((id) => TT.product(id)).filter(Boolean);

    TT.renderProductGrid('[data-featured]', byIds(window.TT_FEATURED));
    TT.renderProductGrid('[data-bestsellers]', byIds(window.TT_BESTSELLERS));

    const collectionsEl = document.querySelector('[data-collections]');
    if (collectionsEl) {
      collectionsEl.innerHTML = (TT.collections || []).map((collection, index) => `
        <a class="collection-card" href="shop.html?collection=${encodeURIComponent(collection.slug)}"
          data-reveal style="--d:${index * 70}ms">
          <img src="${TT.photo(collection.image, 720, 900)}"
            alt="${TT.escapeHTML(collection.name)} collection" width="720" height="900" loading="lazy" decoding="async">
          <div class="collection-body">
            <div>
              <span class="collection-index">0${index + 1} / Collection</span>
              <h3 class="collection-name">${TT.escapeHTML(collection.name)}</h3>
              <p class="collection-tagline">${TT.escapeHTML(collection.tagline)}</p>
            </div>
            <span class="collection-arrow" aria-hidden="true">${arrow}</span>
          </div>
        </a>
      `).join('');
      TT.observeReveals(collectionsEl);
    }
  });
})();

(() => {
  'use strict';

  const ready = (fn) => {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn, { once: true });
    else fn();
  };

  ready(() => {
    const TT = window.TT;
    if (!TT) return;

    const grid = document.querySelector('[data-shop-grid]');
    const empty = document.querySelector('[data-shop-empty]');
    const countEl = document.querySelector('[data-results-count]');
    const sortEl = document.querySelector('[data-sort]');
    const searchEl = document.querySelector('[data-shop-search]');
    const chips = Array.from(document.querySelectorAll('[data-filter]'));
    const clearBtn = document.querySelector('[data-clear-filters]');
    if (!grid) return;

    const params = new URLSearchParams(window.location.search);
    const validSlugs = new Set(['all', ...(TT.collections || []).map((c) => c.slug)]);
    const initialCollection = params.get('collection') || 'all';

    const state = {
      filter: validSlugs.has(initialCollection) ? initialCollection : 'all',
      sort: 'featured',
      q: params.get('q') || '',
    };

    if (searchEl) searchEl.value = state.q;

    const syncControls = () => {
      chips.forEach((chip) => {
        chip.setAttribute('aria-pressed', String(chip.dataset.filter === state.filter));
      });
      if (sortEl) sortEl.value = state.sort;
    };

    const syncUrl = () => {
      const next = new URLSearchParams();
      if (state.filter !== 'all') next.set('collection', state.filter);
      if (state.q.trim()) next.set('q', state.q.trim());
      const query = next.toString();
      window.history.replaceState({}, '', `${window.location.pathname}${query ? `?${query}` : ''}`);
    };

    const matchesQuery = (productData, query) => {
      const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
      if (!tokens.length) return true;
      const haystack = `${productData.name} ${productData.collection} ${(productData.collections || []).join(' ')} ${(productData.tags || []).join(' ')}`.toLowerCase();
      return tokens.every((token) => haystack.includes(token));
    };

    const sortList = (list) => {
      const sorted = list.slice();
      if (state.sort === 'price-asc') sorted.sort((a, b) => a.price - b.price);
      else if (state.sort === 'price-desc') sorted.sort((a, b) => b.price - a.price);
      else if (state.sort === 'name') sorted.sort((a, b) => a.name.localeCompare(b.name));
      return sorted;
    };

    const render = () => {
      let list = TT.products.slice();
      if (state.filter !== 'all') {
        list = list.filter((p) => (p.collections || []).includes(state.filter));
      }
      if (state.q.trim()) list = list.filter((p) => matchesQuery(p, state.q.trim()));
      list = sortList(list);

      if (countEl) {
        countEl.textContent = `${list.length} ${list.length === 1 ? 'style' : 'styles'} of ${TT.products.length}`;
      }

      if (!list.length) {
        grid.innerHTML = '';
        if (empty) empty.hidden = false;
      } else {
        if (empty) empty.hidden = true;
        grid.innerHTML = list.map((p, i) => TT.renderProductCard(p, { delay: i * 45 })).join('');
        TT.observeReveals(grid);
      }

      syncControls();
      syncUrl();
    };

    chips.forEach((chip) => {
      chip.addEventListener('click', () => {
        state.filter = chip.dataset.filter || 'all';
        render();
      });
    });

    sortEl?.addEventListener('change', () => {
      state.sort = sortEl.value;
      render();
    });

    let searchTimer = null;
    searchEl?.addEventListener('input', () => {
      window.clearTimeout(searchTimer);
      searchTimer = window.setTimeout(() => {
        state.q = searchEl.value;
        render();
      }, 150);
    });

    clearBtn?.addEventListener('click', () => {
      state.filter = 'all';
      state.sort = 'featured';
      state.q = '';
      if (searchEl) searchEl.value = '';
      render();
      searchEl?.focus();
    });

    render();
  });
})();

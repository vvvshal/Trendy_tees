/* Trendy Tees — shared storefront engine
   Cart, wishlist, overlays, search, navigation, toasts and product cards. */
(() => {
  'use strict';

  const CART_KEY = 'tt-cart-v1';
  const PROMO_KEY = 'tt-promo-v1';
  const WISH_KEY = 'tt-wishlist-v1';
  const ORDER_KEY = 'tt-last-order-v1';

  const FREE_SHIP_THRESHOLD = 75;
  const FLAT_SHIPPING = 6.95;
  const EXPRESS_SHIPPING = 12;
  const TAX_RATE = 0.08;

  const PROMOS = {
    PINK10: { code: 'PINK10', type: 'percent', value: 10, label: '10% off' },
    WELCOME10: { code: 'WELCOME10', type: 'percent', value: 10, label: '10% off' },
  };

  const $ = (sel, scope = document) => scope.querySelector(sel);
  const $$ = (sel, scope = document) => Array.from(scope.querySelectorAll(sel));

  const money = (value) => {
    const n = Number(value) || 0;
    return `$${n.toLocaleString('en-US', {
      minimumFractionDigits: n % 1 ? 2 : 0,
      maximumFractionDigits: 2,
    })}`;
  };

  const round = (n) => Math.round(n * 100) / 100;

  const escapeHTML = (value = '') =>
    String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const photo = (id, w = 800, h = 1000, q = 80) =>
    `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&h=${h}&q=${q}`;

  const products = window.TT_PRODUCTS || [];
  const product = (id) => products.find((p) => p.id === id) || null;

  const readJSON = (key, fallback) => {
    try {
      const value = JSON.parse(localStorage.getItem(key) || 'null');
      return value == null ? fallback : value;
    } catch {
      return fallback;
    }
  };

  const writeJSON = (key, value) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* storage can be unavailable — the demo still runs for this page */
    }
  };

  /* ── Cart ─────────────────────────────────────────────── */

  const normaliseItem = (item) => {
    if (!item || !item.id || item.price == null) return null;
    const colour = item.color || item.colorName || 'Original';
    const size = item.size || 'M';
    return {
      key: item.key || `${item.id}|${colour}|${size}`,
      id: item.id,
      name: item.name || 'Product',
      price: Number(item.price) || 0,
      qty: Math.max(1, Number(item.qty) || 1),
      color: colour,
      size,
      imageId: item.imageId || (product(item.id)?.images?.[0]?.id ?? ''),
    };
  };

  const readCart = () => {
    const raw = readJSON(CART_KEY, []);
    if (!Array.isArray(raw)) return [];
    return raw.map(normaliseItem).filter(Boolean);
  };

  const commitCart = (cart) => {
    writeJSON(CART_KEY, cart);
    updateCounts(cart);
    document.dispatchEvent(new CustomEvent('tt:cart-change', { detail: { cart } }));
  };

  const addToCart = (productData, options = {}) => {
    if (!productData) return null;
    const colour = options.color || productData.colorName || productData.colors?.[0]?.name || 'Original';
    const size = options.size || 'M';
    const qty = Math.max(1, Number(options.qty) || 1);
    const cart = readCart();
    const key = `${productData.id}|${colour}|${size}`;
    const existing = cart.find((line) => line.key === key);
    if (existing) {
      existing.qty += qty;
    } else {
      cart.push({
        key,
        id: productData.id,
        name: productData.name,
        price: productData.price,
        qty,
        color: colour,
        size,
        imageId: productData.images?.[0]?.id || '',
      });
    }
    commitCart(cart);
    toast(`Added to bag — ${colour} / ${size}`);
    return key;
  };

  const changeQty = (key, delta) => {
    const cart = readCart();
    const line = cart.find((item) => item.key === key);
    if (!line) return;
    line.qty += delta;
    const next = line.qty <= 0 ? cart.filter((item) => item.key !== key) : cart;
    commitCart(next);
  };

  const removeLine = (key) => {
    const cart = readCart().filter((item) => item.key !== key);
    commitCart(cart);
    toast('Removed from bag');
  };

  const clearCart = () => commitCart([]);

  const cartCount = (cart = readCart()) => cart.reduce((sum, item) => sum + item.qty, 0);
  const cartSubtotal = (cart = readCart()) => cart.reduce((sum, item) => sum + item.qty * item.price, 0);

  /* ── Promotions ───────────────────────────────────────── */

  const getPromoCode = () => {
    try {
      return String(localStorage.getItem(PROMO_KEY) || '').toUpperCase();
    } catch {
      return '';
    }
  };

  const getPromo = () => {
    const code = getPromoCode();
    if (!code) return null;
    const def = PROMOS[code];
    return def ? { ...def, valid: true } : { code, valid: false, label: 'Invalid code' };
  };

  const applyPromo = (rawCode) => {
    const code = String(rawCode || '').trim().toUpperCase();
    if (!code) return { ok: false, message: 'Enter a promo code.' };
    if (!PROMOS[code]) return { ok: false, message: `We don't recognise "${code}".` };
    try {
      localStorage.setItem(PROMO_KEY, code);
    } catch {
      /* ignore */
    }
    document.dispatchEvent(new CustomEvent('tt:promo-change'));
    return { ok: true, message: `${PROMOS[code].label} applied with ${code}.` };
  };

  const clearPromo = () => {
    try {
      localStorage.removeItem(PROMO_KEY);
    } catch {
      /* ignore */
    }
    document.dispatchEvent(new CustomEvent('tt:promo-change'));
  };

  const computeTotals = (options = {}) => {
    const cart = readCart();
    const subtotal = cartSubtotal(cart);
    const promo = getPromo();
    let discount = 0;
    if (promo?.valid && subtotal > 0) {
      discount = promo.type === 'percent' ? (subtotal * promo.value) / 100 : promo.value;
      discount = Math.min(discount, subtotal);
      discount = round(discount);
    }

    const method = options.shippingMethod || 'standard';
    let shipping = 0;
    if (cart.length) {
      if (method === 'express') {
        shipping = EXPRESS_SHIPPING;
      } else {
        shipping = subtotal - discount >= FREE_SHIP_THRESHOLD ? 0 : FLAT_SHIPPING;
      }
    }

    const taxable = Math.max(0, subtotal - discount);
    const tax = subtotal ? round(taxable * TAX_RATE) : 0;
    const total = round(Math.max(0, subtotal - discount) + shipping + tax);

    return {
      cart,
      count: cartCount(cart),
      subtotal: round(subtotal),
      discount,
      shipping: round(shipping),
      tax,
      total,
      promo,
      shippingMethod: method,
      freeRemaining: round(Math.max(0, FREE_SHIP_THRESHOLD - (subtotal - discount))),
      freeAchieved: subtotal - discount >= FREE_SHIP_THRESHOLD,
    };
  };

  /* ── Wishlist ─────────────────────────────────────────── */

  const readWishlist = () => {
    const value = readJSON(WISH_KEY, []);
    return Array.isArray(value) ? value : [];
  };

  const isSaved = (id) => readWishlist().includes(id);

  const toggleWish = (id) => {
    const list = readWishlist();
    const saved = list.includes(id);
    const next = saved ? list.filter((entry) => entry !== id) : [...list, id];
    writeJSON(WISH_KEY, next);
    $$(`[data-wish="${id}"]`).forEach((button) => {
      button.setAttribute('aria-pressed', String(!saved));
      button.classList.toggle('is-saved', !saved);
      const label = button.dataset.wishLabel || 'item';
      button.setAttribute('aria-label', `${saved ? 'Save' : 'Remove'} ${label} ${saved ? 'to' : 'from'} wishlist`);
    });
    toast(saved ? 'Removed from wishlist' : 'Saved to wishlist');
  };

  /* ── Icons ────────────────────────────────────────────── */

  const heartIcon = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 20.4 4.6 13a4.9 4.9 0 0 1 0-7 4.9 4.9 0 0 1 7 0l.4.4.4-.4a4.9 4.9 0 0 1 7 0 4.9 4.9 0 0 1 0 7Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>`;

  const closeIcon = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m6 6 12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>`;

  const arrowIcon = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 12h15m0 0-5.5-5.5M19 12l-5.5 5.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  /* ── Product cards ────────────────────────────────────── */

  const renderProductCard = (p, options = {}) => {
    if (!p) return '';
    const front = p.images?.[0];
    const back = p.images?.[1];
    const badge = p.badge
      ? `<span class="badge ${p.badge === 'New' ? 'badge--pink' : ''}">${escapeHTML(p.badge)}</span>`
      : '';
    const saved = isSaved(p.id);
    return `
      <article class="product-card${back ? ' has-alt' : ''}" data-reveal${options.delay ? ` style="--d:${options.delay}ms"` : ''}>
        <div class="product-media">
          <a class="product-media-link" href="product.html?id=${encodeURIComponent(p.id)}" aria-label="${escapeHTML(p.name)}, ${money(p.price)}">
            <img class="product-img product-img--front" src="${photo(front.id, 700, 875)}"
              alt="${escapeHTML(front.alt || p.name)}" loading="lazy" decoding="async" width="700" height="875">
            ${back ? `<img class="product-img product-img--back" src="${photo(back.id, 700, 875)}" alt="" aria-hidden="true" loading="lazy" decoding="async" width="700" height="875">` : ''}
            ${badge}
          </a>
          <button class="wish-btn${saved ? ' is-saved' : ''}" type="button" data-wish="${p.id}" data-wish-label="${escapeHTML(p.name)}"
            aria-label="${saved ? 'Remove' : 'Save'} ${escapeHTML(p.name)} ${saved ? 'from' : 'to'} wishlist"
            aria-pressed="${saved}">${heartIcon}</button>
          <button class="quick-add" type="button" data-quick-add="${p.id}">
            Quick add <span aria-hidden="true">+</span>
          </button>
        </div>
        <div class="product-info">
          <p class="product-kicker">${escapeHTML(p.collection)}</p>
          <h3 class="product-name"><a href="product.html?id=${encodeURIComponent(p.id)}">${escapeHTML(p.name)}</a></h3>
          <p class="product-price">${money(p.price)}</p>
        </div>
      </article>`;
  };

  const renderProductGrid = (target, list, options = {}) => {
    const el = typeof target === 'string' ? $(target) : target;
    if (!el) return;
    el.innerHTML = list.map((p, i) => renderProductCard(p, { delay: i * 60 })).join('');
    observeReveals(el);
  };

  /* ── Toast ────────────────────────────────────────────── */

  let toastTimer = null;
  const ensureToast = () => {
    let el = $('[data-toast]');
    if (!el) {
      el = document.createElement('div');
      el.className = 'toast';
      el.setAttribute('data-toast', '');
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    return el;
  };

  function toast(message) {
    const el = ensureToast();
    el.textContent = message;
    el.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => el.classList.remove('is-visible'), 2600);
  }

  /* ── Cart drawer ──────────────────────────────────────── */

  const cartLineHTML = (item, compact = false) => `
    <article class="cart-line${compact ? ' cart-line--compact' : ''}">
      <a class="cart-line-media" href="product.html?id=${encodeURIComponent(item.id)}" tabindex="-1" aria-hidden="true">
        <img src="${photo(item.imageId, 160, 200, 70)}" alt="" loading="lazy" decoding="async" width="160" height="200">
      </a>
      <div class="cart-line-body">
        <div class="cart-line-top">
          <h3 class="cart-line-name"><a href="product.html?id=${encodeURIComponent(item.id)}">${escapeHTML(item.name)}</a></h3>
          <p class="cart-line-price">${money(item.price * item.qty)}</p>
        </div>
        <p class="cart-line-meta">${escapeHTML(item.color)} / ${escapeHTML(item.size)}</p>
        <div class="cart-line-tools">
          <div class="qty-stepper" role="group" aria-label="Quantity for ${escapeHTML(item.name)}">
            <button type="button" data-dec="${escapeHTML(item.key)}" aria-label="Decrease quantity">−</button>
            <span aria-live="polite">${item.qty}</span>
            <button type="button" data-inc="${escapeHTML(item.key)}" aria-label="Increase quantity">+</button>
          </div>
          <button type="button" class="cart-remove" data-remove="${escapeHTML(item.key)}">Remove</button>
        </div>
      </div>
    </article>`;

  const ensureDrawer = () => {
    if ($('[data-cart-drawer]')) return;
    const wrap = document.createElement('div');
    wrap.innerHTML = `
      <div class="cart-overlay" data-cart-overlay aria-hidden="true"></div>
      <aside class="cart-drawer" data-cart-drawer role="dialog" aria-modal="true" aria-label="Shopping bag" aria-hidden="true">
        <div class="cart-drawer-head">
          <h2 class="cart-drawer-title">Your bag <span class="count-badge" data-cart-count>0</span></h2>
          <button type="button" class="icon-btn" data-cart-close aria-label="Close bag">${closeIcon}</button>
        </div>
        <div class="cart-drawer-body">
          <div class="cart-empty cart-empty--drawer" data-drawer-empty>
            <p class="cart-empty-kicker">Your bag is empty</p>
            <p class="cart-empty-copy">Good things are waiting. Start with the new drop.</p>
            <a class="btn btn--primary" href="shop.html">Shop the collection</a>
          </div>
          <div class="cart-lines" data-drawer-lines></div>
        </div>
        <div class="cart-drawer-foot" data-drawer-foot>
          <div class="ship-meter" data-drawer-meter>
            <div class="ship-meter-track"><span data-drawer-meter-fill></span></div>
            <p class="ship-meter-note" data-drawer-meter-note></p>
          </div>
          <div class="cart-subtotal-row">
            <span>Subtotal</span>
            <span class="cart-subtotal-value" data-drawer-subtotal>$0</span>
          </div>
          <p class="cart-tax-note">Taxes and shipping calculated at checkout.</p>
          <a class="btn btn--primary btn--block" href="checkout.html">Checkout</a>
          <a class="btn btn--ghost btn--block" href="cart.html">View bag</a>
        </div>
      </aside>`;
    while (wrap.firstChild) document.body.appendChild(wrap.firstChild);
  };

  const renderDrawer = () => {
    const linesEl = $('[data-drawer-lines]');
    if (!linesEl) return;
    const totals = computeTotals();
    linesEl.innerHTML = totals.cart.map((item) => cartLineHTML(item, true)).join('');
    const empty = $('[data-drawer-empty]');
    const foot = $('[data-drawer-foot]');
    if (empty) empty.hidden = totals.cart.length > 0;
    if (foot) foot.hidden = totals.cart.length === 0;
    const subtotal = $('[data-drawer-subtotal]');
    if (subtotal) subtotal.textContent = money(totals.subtotal);
    const fill = $('[data-drawer-meter-fill]');
    const note = $('[data-drawer-meter-note]');
    if (fill) {
      const pct = Math.min(100, (totals.subtotal - totals.discount) / FREE_SHIP_THRESHOLD * 100);
      fill.style.width = `${Math.max(0, pct)}%`;
      fill.classList.toggle('is-complete', totals.freeAchieved);
    }
    if (note) {
      note.textContent = totals.freeAchieved
        ? 'You unlocked free standard shipping.'
        : `You're ${money(totals.freeRemaining)} away from free shipping.`;
    }
  };

  let lastFocus = null;

  const lockScroll = () => document.documentElement.classList.add('no-scroll');
  const unlockScroll = () => {
    if (!$('.cart-drawer.is-open') && !$('.search-overlay.is-open') && !$('.mobile-nav.is-open')) {
      document.documentElement.classList.remove('no-scroll');
    }
  };

  const openDrawer = () => {
    const drawer = $('[data-cart-drawer]');
    const overlay = $('[data-cart-overlay]');
    if (!drawer) return;
    lastFocus = document.activeElement;
    renderDrawer();
    drawer.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
    overlay?.classList.add('is-open');
    overlay?.setAttribute('aria-hidden', 'false');
    lockScroll();
    window.setTimeout(() => $('[data-cart-close]', drawer)?.focus(), 80);
  };

  const closeDrawer = (restore = true) => {
    const drawer = $('[data-cart-drawer]');
    const overlay = $('[data-cart-overlay]');
    if (!drawer) return;
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    overlay?.classList.remove('is-open');
    overlay?.setAttribute('aria-hidden', 'true');
    unlockScroll();
    if (restore && lastFocus instanceof HTMLElement) lastFocus.focus();
  };

  /* ── Search overlay ───────────────────────────────────── */

  const ensureSearch = () => {
    if ($('.search-overlay')) return;
    const el = document.createElement('div');
    el.className = 'search-overlay';
    el.setAttribute('data-search-overlay', '');
    el.innerHTML = `
      <div class="search-backdrop" data-search-close></div>
      <div class="search-panel" role="dialog" aria-modal="true" aria-label="Search products">
        <div class="container">
          <div class="search-head">
            <form class="search-form" action="shop.html" method="get" role="search">
              <label class="sr-only" for="site-search">Search the collection</label>
              <span class="search-glyph" aria-hidden="true">
                <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="m16 16 4 4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
              </span>
              <input id="site-search" name="q" type="search" autocomplete="off" placeholder="Search tees, collections, moods…"
                data-search-input aria-controls="search-results">
              <button type="button" class="search-close" data-search-close>Close</button>
            </form>
          </div>
          <div class="search-results" id="search-results" data-search-results aria-live="polite"></div>
        </div>
      </div>`;
    document.body.appendChild(el);
  };

  const searchResultsHTML = (query) => {
    const q = query.trim().toLowerCase();
    if (!q) {
      const suggestions = ['skeleton-hand', 'original-cat', 'cloud-crew', 'club-red'].map(product).filter(Boolean);
      return `
        <p class="search-hint">Popular right now</p>
        <div class="search-grid">${suggestions.map((p) => `
          <a class="search-result" href="product.html?id=${encodeURIComponent(p.id)}">
            <img src="${photo(p.images[0].id, 140, 175, 65)}" alt="" width="140" height="175" loading="lazy">
            <span class="search-result-info">
              <span class="search-result-name">${escapeHTML(p.name)}</span>
              <span class="search-result-meta">${escapeHTML(p.collection)} · ${money(p.price)}</span>
            </span>
          </a>`).join('')}</div>`;
    }

    const results = products.filter((p) => {
      const haystack = `${p.name} ${p.collection} ${(p.collections || []).join(' ')} ${(p.tags || []).join(' ')}`.toLowerCase();
      return haystack.includes(q);
    });

    if (!results.length) {
      return `<div class="search-empty"><p>No matches for “${escapeHTML(query)}”.</p><a class="link-arrow" href="shop.html">Browse everything ${arrowIcon}</a></div>`;
    }

    return `
      <p class="search-hint">${results.length} ${results.length === 1 ? 'match' : 'matches'}</p>
      <div class="search-grid">${results.slice(0, 6).map((p) => `
        <a class="search-result" href="product.html?id=${encodeURIComponent(p.id)}">
          <img src="${photo(p.images[0].id, 140, 175, 65)}" alt="" width="140" height="175" loading="lazy">
          <span class="search-result-info">
            <span class="search-result-name">${escapeHTML(p.name)}</span>
            <span class="search-result-meta">${escapeHTML(p.collection)} · ${money(p.price)}</span>
          </span>
        </a>`).join('')}</div>
      <a class="link-arrow search-view-all" href="shop.html?q=${encodeURIComponent(query)}">View all results ${arrowIcon}</a>`;
  };

  let lastSearchFocus = null;

  const openSearch = () => {
    const overlay = $('.search-overlay');
    if (!overlay) return;
    lastSearchFocus = document.activeElement;
    overlay.classList.add('is-open');
    lockScroll();
    const input = $('[data-search-input]', overlay);
    const results = $('[data-search-results]', overlay);
    if (results && !results.innerHTML.trim()) results.innerHTML = searchResultsHTML('');
    window.setTimeout(() => input?.focus(), 90);
  };

  const closeSearch = (restore = true) => {
    const overlay = $('.search-overlay');
    if (!overlay) return;
    overlay.classList.remove('is-open');
    unlockScroll();
    if (restore && lastSearchFocus instanceof HTMLElement) lastSearchFocus.focus();
  };

  /* ── Mobile navigation ────────────────────────────────── */

  const ensureMobileNav = () => {
    if ($('.mobile-nav')) return;
    const el = document.createElement('div');
    el.className = 'mobile-nav';
    el.id = 'mobile-nav';
    el.setAttribute('data-mobile-nav', '');
    el.innerHTML = `
      <div class="mobile-nav-head">
        <a class="brand" href="index.html">trendy<span>.</span>tees</a>
        <button type="button" class="icon-btn" data-nav-close aria-label="Close menu">${closeIcon}</button>
      </div>
      <nav class="mobile-nav-links" aria-label="Mobile">
        <a href="shop.html"><span>01</span>Shop all</a>
        <a href="shop.html?collection=graphic"><span>02</span>Graphic</a>
        <a href="shop.html?collection=oversized"><span>03</span>Oversized</a>
        <a href="shop.html?collection=essentials"><span>04</span>Essentials</a>
        <a href="shop.html?collection=limited"><span>05</span>Limited</a>
        <a href="about.html"><span>06</span>Our story</a>
        <a href="contact.html"><span>07</span>Contact</a>
      </nav>
      <div class="mobile-nav-foot">
        <p class="mobile-nav-note">Free shipping over $75 · 30-day returns</p>
        <a class="btn btn--primary btn--block" href="shop.html">Shop the drop</a>
      </div>`;
    document.body.appendChild(el);
  };

  const openNav = () => {
    const nav = $('.mobile-nav');
    if (!nav) return;
    nav.classList.add('is-open');
    nav.setAttribute('aria-hidden', 'false');
    $('[data-nav-open]')?.setAttribute('aria-expanded', 'true');
    lockScroll();
    window.setTimeout(() => $('[data-nav-close]', nav)?.focus(), 80);
  };

  const closeNav = () => {
    const nav = $('.mobile-nav');
    if (!nav) return;
    nav.classList.remove('is-open');
    nav.setAttribute('aria-hidden', 'true');
    $('[data-nav-open]')?.setAttribute('aria-expanded', 'false');
    unlockScroll();
    $('[data-nav-open]')?.focus();
  };

  /* ── Header + counts ──────────────────────────────────── */

  const updateCounts = (cart = readCart()) => {
    const count = cartCount(cart);
    $$('[data-cart-count]').forEach((node) => {
      node.textContent = count;
      if (node.classList.contains('bag-count')) {
        node.classList.remove('is-bumping');
        void node.offsetWidth;
        node.classList.add('is-bumping');
      }
    });
  };

  const initHeader = () => {
    const header = $('[data-header]');
    if (!header) return;
    const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 10);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  };

  const initScrollProgress = () => {
    if ($('.scroll-progress')) return;
    const bar = document.createElement('div');
    bar.className = 'scroll-progress';
    bar.setAttribute('aria-hidden', 'true');
    document.body.appendChild(bar);
    const update = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const progress = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      bar.style.transform = `scaleX(${progress})`;
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
  };

  /* ── Reveals ──────────────────────────────────────────── */

  let revealObserver = null;
  const prefersReduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const observeReveals = (scope = document) => {
    const items = $$('[data-reveal]', scope).filter((el) => !el.classList.contains('is-in'));
    if (!items.length) return;
    if (prefersReduced() || !('IntersectionObserver' in window)) {
      items.forEach((el) => el.classList.add('is-in'));
      return;
    }
    if (!revealObserver) {
      revealObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-in');
          revealObserver.unobserve(entry.target);
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    }
    items.forEach((el) => revealObserver.observe(el));
  };

  /* ── Forms ────────────────────────────────────────────── */

  const validEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());

  const initNewsletters = () => {
    $$('[data-newsletter]').forEach((form) => {
      const note = form.parentElement?.querySelector('[data-newsletter-note]') || $('[data-newsletter-note]', form);
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        const input = $('input[type="email"]', form);
        const value = input?.value || '';
        if (!validEmail(value)) {
          if (note) {
            note.textContent = 'Enter a valid email address.';
            note.classList.add('is-error');
          }
          input?.focus();
          return;
        }
        if (note) {
          note.textContent = "You're in — check your inbox for 10% off your first tee.";
          note.classList.remove('is-error');
          note.classList.add('is-success');
        }
        form.reset();
        toast('Welcome to the list. Check your inbox.');
      });
    });
  };

  /* ── Focus trap ───────────────────────────────────────── */

  const trapFocus = (event, container) => {
    if (event.key !== 'Tab') return;
    const focusables = $$('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])', container)
      .filter((el) => el.offsetParent !== null);
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  /* ── Global events ────────────────────────────────────── */

  const bindEvents = () => {
    document.addEventListener('click', (event) => {
      const target = event.target.closest(
        '[data-cart-open],[data-cart-close],[data-cart-overlay],[data-quick-add],[data-inc],[data-dec],[data-remove],' +
        '[data-wish],[data-search-open],[data-search-close],[data-nav-open],[data-nav-close]'
      );
      if (!target) return;

      if (target.hasAttribute('data-cart-open')) {
        event.preventDefault();
        openDrawer();
        return;
      }
      if (target.hasAttribute('data-cart-close') || target.hasAttribute('data-cart-overlay')) {
        event.preventDefault();
        closeDrawer(false);
        return;
      }
      if (target.dataset.quickAdd) {
        const p = product(target.dataset.quickAdd);
        if (!p) return;
        const available = p.sizes.find((size) => !(p.soldOut || []).includes(size)) || 'M';
        addToCart(p, { size: available, color: p.colorName, qty: 1 });
        openDrawer();
        return;
      }
      if (target.dataset.inc) {
        changeQty(target.dataset.inc, 1);
        return;
      }
      if (target.dataset.dec) {
        changeQty(target.dataset.dec, -1);
        return;
      }
      if (target.dataset.remove) {
        removeLine(target.dataset.remove);
        return;
      }
      if (target.dataset.wish) {
        toggleWish(target.dataset.wish);
        return;
      }
      if (target.hasAttribute('data-search-open')) {
        event.preventDefault();
        openSearch();
        return;
      }
      if (target.hasAttribute('data-search-close')) {
        event.preventDefault();
        closeSearch(false);
        return;
      }
      if (target.hasAttribute('data-nav-open')) {
        event.preventDefault();
        openNav();
        return;
      }
      if (target.hasAttribute('data-nav-close')) {
        event.preventDefault();
        closeNav();
      }
    });

    document.addEventListener('input', (event) => {
      if (event.target.matches('[data-search-input]')) {
        const results = $('[data-search-results]');
        if (results) results.innerHTML = searchResultsHTML(event.target.value);
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        if ($('.search-overlay.is-open')) { closeSearch(); return; }
        if ($('[data-cart-drawer].is-open')) { closeDrawer(); return; }
        if ($('.mobile-nav.is-open')) { closeNav(); return; }
      }
      if (event.key !== 'Tab') return;
      if ($('[data-cart-drawer].is-open')) trapFocus(event, $('[data-cart-drawer]'));
      else if ($('.search-overlay.is-open')) trapFocus(event, $('.search-panel'));
      else if ($('.mobile-nav.is-open')) trapFocus(event, $('.mobile-nav'));
    });

    document.addEventListener('tt:cart-change', () => {
      updateCounts();
      renderDrawer();
    });
    window.addEventListener('storage', (event) => {
      if (event.key === CART_KEY) {
        updateCounts();
        renderDrawer();
        document.dispatchEvent(new CustomEvent('tt:cart-change', { detail: { cart: readCart() } }));
      }
    });
  };

  /* ── Boot ─────────────────────────────────────────────── */

  const init = () => {
    ensureDrawer();
    ensureSearch();
    ensureMobileNav();
    initHeader();
    initScrollProgress();
    bindEvents();
    initNewsletters();
    updateCounts();
    renderDrawer();
    $$('[data-wish]').forEach((button) => {
      if (isSaved(button.dataset.wish)) button.classList.add('is-saved');
    });
    observeReveals();
  };

  const api = {
    money,
    round,
    photo,
    escapeHTML,
    product,
    products,
    collections: window.TT_COLLECTIONS || [],
    cart: readCart,
    addToCart,
    changeQty,
    removeLine,
    clearCart,
    cartCount,
    subtotal: cartSubtotal,
    computeTotals,
    applyPromo,
    clearPromo,
    getPromo,
    isSaved,
    toggleWish,
    toast,
    renderProductCard,
    renderProductGrid,
    observeReveals,
    validEmail,
    openDrawer,
    closeDrawer,
    icons: { heart: heartIcon, close: closeIcon, arrow: arrowIcon },
    lineHTML: cartLineHTML,
    saveOrder: (order) => writeJSON(ORDER_KEY, order),
    getLastOrder: () => readJSON(ORDER_KEY, null),
    readJSON,
    writeJSON,
    FREE_SHIP_THRESHOLD,
    TAX_RATE,
  };

  window.TT = api;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();

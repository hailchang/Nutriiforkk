/* ====================================================================
   Spoonwithscale — site-wide JS
   - Product catalog
   - Cart state (localStorage)
   - Nav + footer injection
   - Toast notifications
   ==================================================================== */

(function () {
  // ---- Catalog -------------------------------------------------------
  const CATALOG = [
    {
      id: 'fork',
      category: 'forks',
      name: 'The Fork',
      tagline: 'The smart fork that reads every bite',
      price: 35,
      materialPrices: { 'Steel': 45, 'Aluminum': 35, 'Titanium': 55 },
      rating: 4.93,
      reviews: 2184,
      badge: 'Bestseller',
      badgeColor: 'primary',
      meta: ['Titanium', '30 g', '7-day battery'],
      meta2: 'Voice assistant, dishwasher-safe',
      finishes: ['Aluminum', 'Steel', 'Titanium'],
      sizes: ['Standard'],
      stock: 'In stock — ships in 2 days',
      slot: 'hero-fork',
    },
    {
      id: 'charger-dock',
      category: 'accessories',
      name: 'Charging dock',
      tagline: 'USB-C dock for your fork',
      price: 19,
      rating: 4.85,
      reviews: 921,
      meta: ['USB-C', 'Matte aluminum'],
      meta2: '90-min full charge',
      finishes: ['Aluminum'],
      sizes: ['One size'],
      stock: 'In stock — ships in 2 days',
      slot: 'dock',
    },
    {
      id: 'travel-case',
      category: 'accessories',
      name: 'Travel case',
      tagline: 'Five top-ups on the go',
      price: 29,
      rating: 4.74,
      reviews: 540,
      meta: ['Pocket-size', '5 top-up charges'],
      meta2: 'Magnetic close',
      finishes: ['Slate', 'Sand'],
      sizes: ['One size'],
      stock: 'In stock — ships in 2 days',
      slot: 'case',
    },
  ];

  // ---- Cart ----------------------------------------------------------
  const CART_KEY = 'sws.cart.v1';

  function readCart() {
    try {
      return JSON.parse(localStorage.getItem(CART_KEY) || '[]');
    } catch {
      return [];
    }
  }
  function writeCart(items) {
    localStorage.setItem(CART_KEY, JSON.stringify(items));
    updateCartBadges();
    window.dispatchEvent(new CustomEvent('sws:cart-changed', { detail: items }));
  }
  function addToCart(productId, options = {}) {
    const items = readCart();
    const qty = options.qty || 1;
    const finish = options.finish || null;
    const size = options.size || null;
    const key = `${productId}|${finish || ''}|${size || ''}`;
    const existing = items.find(i => i.key === key);
    if (existing) {
      existing.qty += qty;
    } else {
      items.push({ key, productId, qty, finish, size });
    }
    writeCart(items);
    showToast(productId);
  }
  function updateCartItem(key, qty) {
    const items = readCart();
    const item = items.find(i => i.key === key);
    if (!item) return;
    if (qty <= 0) {
      writeCart(items.filter(i => i.key !== key));
    } else {
      item.qty = qty;
      writeCart(items);
    }
  }
  function clearCart() { writeCart([]); }

  function cartCount() {
    return readCart().reduce((s, i) => s + i.qty, 0);
  }
  // Price for a product given the chosen material (falls back to base price).
  function priceFor(productId, finish) {
    const p = CATALOG.find(p => p.id === productId);
    if (!p) return 0;
    if (p.materialPrices && finish && p.materialPrices[finish] != null) return p.materialPrices[finish];
    return p.price;
  }
  function cartSubtotal() {
    return readCart().reduce((s, i) => s + priceFor(i.productId, i.finish) * i.qty, 0);
  }
  function updateCartBadges() {
    const n = cartCount();
    document.querySelectorAll('[data-cart-count]').forEach(el => {
      el.dataset.count = n;
      el.textContent = n;
    });
  }

  // ---- Toast ---------------------------------------------------------
  function ensureToastHost() {
    let host = document.querySelector('.toast-host');
    if (!host) {
      host = document.createElement('div');
      host.className = 'toast-host';
      document.body.appendChild(host);
    }
    return host;
  }
  function showToast(productId) {
    const p = CATALOG.find(p => p.id === productId);
    const host = ensureToastHost();
    const t = document.createElement('div');
    t.className = 'toast';
    t.innerHTML = `
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>
      Added ${p ? p.name : 'item'} to your cart
      <a href="cart.html">View cart</a>
    `;
    host.appendChild(t);
    setTimeout(() => {
      t.style.transition = 'opacity 200ms, transform 200ms';
      t.style.opacity = '0';
      t.style.transform = 'translateY(8px)';
      setTimeout(() => t.remove(), 250);
    }, 2800);
  }

  // ---- Nav + footer markup ------------------------------------------
  function renderNav(activeCategory) {
    return `
<nav class="nav">
  <a href="index.html" class="nav-logo"><img src="assets/logo-mark.png?v=5" class="nav-logo-img" alt="NutriiFork"/>Nutriifork</a>
  <div class="nav-cats">
    <a class="nav-cat ${activeCategory==='home'?'active':''}" href="index.html">
      <span class="nav-cat-label">Home</span>
    </a>
    <a class="nav-cat ${activeCategory==='shop'?'active':''}" href="product.html?id=fork">
      <span class="nav-cat-label">The Fork</span>
    </a>
    <a class="nav-cat ${activeCategory==='accessories'?'active':''}" href="shop.html?cat=accessories">
      <span class="nav-cat-label">Accessories</span>
    </a>
  </div>
  <div class="nav-right">
    <div class="acct" data-acct>
      <button class="icon-btn" type="button" aria-label="Account" aria-haspopup="true" aria-expanded="false" data-acct-toggle>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/></svg>
      </button>
      <div class="acct-menu" data-acct-menu role="menu">
        <div class="acct-menu-label">Help &amp; account</div>
        <a href="about.html" role="menuitem">About us</a>
        <a href="faq.html" role="menuitem">FAQ</a>
        <a href="contact.html" role="menuitem">Support</a>
        <a href="faq.html#shipping" role="menuitem">Shipping</a>
        <a href="faq.html#returns" role="menuitem">Returns</a>
        <a href="faq.html#warranty" role="menuitem">Warranty</a>
        <div class="acct-menu-div"></div>
        <a href="#" data-open-chat role="menuitem">Live chat</a>
      </div>
    </div>
    <a class="icon-btn" href="shop.html" aria-label="Search">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
    </a>
    <a class="icon-btn" href="cart.html" aria-label="Cart">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 7h14l-1.5 11H6.5L5 7z"/><path d="M9 7V5a3 3 0 0 1 6 0v2"/></svg>
      <span class="cart-badge" data-cart-count data-count="0">0</span>
    </a>
  </div>
</nav>
    `;
  }

  function renderFooter() {
    return `
<footer class="site-footer">
  <div class="footer-inner">
    <div class="footer-cols">
      <div class="footer-brand">
        <div class="footer-brand-mark">Nutriifork</div>
        <div class="footer-brand-tag">Smart utensils that read gram weight as you eat. Eat normally. Track effortlessly.</div>
        <div class="footer-socials">
          <a href="contact.html" aria-label="Instagram"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg></a>
          <a href="contact.html" aria-label="Twitter"><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M4 4h4l4 6 5-6h2l-6 8 7 8h-4l-5-7-6 7H3l7-9z"/></svg></a>
          <a href="contact.html" aria-label="YouTube"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="6" width="20" height="12" rx="3"/><path d="m10 9 5 3-5 3z" fill="currentColor"/></svg></a>
          <a href="contact.html" aria-label="TikTok"><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M14 3v10.5a3.5 3.5 0 1 1-3.5-3.5V13a1 1 0 1 0 1 1V3h2.5c.2 1.8 1.5 3 3 3v2.5c-1.2 0-2.3-.4-3-1z"/></svg></a>
        </div>
      </div>
      <div class="fcol">
        <h6>Shop</h6>
        <a href="product.html?id=fork">The Fork</a>
        <a href="shop.html?cat=accessories">Accessories</a>
        <a href="product.html?id=charger-dock">Charging dock</a>
        <a href="product.html?id=travel-case">Travel case</a>
        <a href="shop.html">All products</a>
      </div>
      <div class="fcol">
        <h6>Support</h6>
        <a href="faq.html">FAQ</a>
        <a href="#" data-open-chat>Live chat</a>
        <a href="contact.html">Contact us</a>
        <a href="faq.html#shipping">Shipping</a>
        <a href="faq.html#returns">Returns</a>
        <a href="faq.html#warranty">Warranty</a>
      </div>
      <div class="fcol">
        <h6>Company</h6>
        <a href="about.html">About us</a>
        <a href="about.html#story">Our story</a>
        <a href="about.html#mission">Mission</a>
        <a href="contact.html">Press</a>
        <a href="contact.html">Careers</a>
      </div>
      <div class="fcol">
        <h6>Get it</h6>
        <a href="#">iOS app</a>
        <a href="#">Android app</a>
        <a href="#">Gift cards</a>
        <a href="#">Wholesale</a>
      </div>
    </div>
    <div class="footer-bottom">
      <span>© 2026 Nutriifork, Inc.</span>
      <span class="footer-spacer"></span>
      <a href="#">Privacy</a>
      <a href="#">Terms</a>
      <a href="#">Accessibility</a>
      <a href="#">Sitemap</a>
    </div>
  </div>
</footer>
    `;
  }

  // ---- Image-slot helper --------------------------------------------
  function imgSlot(id, placeholder, opts = {}) {
    const shape = opts.shape || 'rounded';
    const radius = opts.radius || 14;
    const src = opts.src ? ` src="${opts.src}"` : '';
    const fit = opts.fit ? ` fit="${opts.fit}"` : '';
    const style = opts.style ? ` style="${opts.style}"` : '';
    return `<image-slot id="${id}" shape="${shape}" radius="${radius}" placeholder="${placeholder}"${src}${fit}${style}></image-slot>`;
  }

  // ---- Public API ----------------------------------------------------
  window.SWS = {
    CATALOG,
    getProduct: id => CATALOG.find(p => p.id === id),
    byCategory: cat => CATALOG.filter(p => p.category === cat),
    readCart, writeCart, addToCart, updateCartItem, clearCart,
    cartCount, cartSubtotal, priceFor,
    renderNav, renderFooter,
    imgSlot,
    showToast,
  };

  // Auto-mount nav + footer when DOM ready
  document.addEventListener('DOMContentLoaded', () => {
    const navHost = document.querySelector('[data-mount-nav]');
    if (navHost) {
      navHost.outerHTML = renderNav(navHost.dataset.mountNav || '');
    }
    const footHost = document.querySelector('[data-mount-footer]');
    if (footHost) {
      footHost.outerHTML = renderFooter();
    }
    updateCartBadges();
  });

  // Keep badges in sync across tabs
  window.addEventListener('storage', e => {
    if (e.key === CART_KEY) updateCartBadges();
  });

  // Account dropdown menu (open on click, close on outside click / Esc)
  document.addEventListener('click', e => {
    const acct = document.querySelector('[data-acct]');
    if (!acct) return;
    const toggle = e.target.closest('[data-acct-toggle]');
    if (toggle && acct.contains(toggle)) {
      e.preventDefault();
      const open = acct.classList.toggle('open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      return;
    }
    if (!e.target.closest('[data-acct-menu]')) {
      acct.classList.remove('open');
      const t = acct.querySelector('[data-acct-toggle]');
      if (t) t.setAttribute('aria-expanded', 'false');
    }
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    const acct = document.querySelector('[data-acct].open');
    if (acct) {
      acct.classList.remove('open');
      const t = acct.querySelector('[data-acct-toggle]');
      if (t) { t.setAttribute('aria-expanded', 'false'); t.focus(); }
    }
  });
})();

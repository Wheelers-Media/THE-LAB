// Shared site chrome behaviour: currency toggle, mobile menu, cart badge, current-page highlight.
// Loaded (not deferred) in <head> on every page so window.setCurrency exists before the service-page builders wrap it.
// The follow-up email's personal link (/contact/#finish=<token>): kept for intake.js and taken out of the address
// bar here, before the pixel below can read it.
window.labFinish = (location.hash.match(/^#finish=([0-9a-f]{32})$/) || [])[1];
if (window.labFinish) history.replaceState(null, '', location.pathname + location.search);

// ── Meta pixel ───────────────────────────────────────────────────────────────
// Dataset "666" (THE LAB) in Eric's Meta Business account. PageView on every page; AddToCart fires from store.js
// and the diesel builder through window.labTrack. Shopify's Facebook & Instagram channel sends InitiateCheckout and
// Purchase from checkout on the same pixel, so they are not fired here (no double counting).
!function (f, b, e, v, n, t, s) {
    if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
    if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = [];
    t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
}(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
fbq('init', '697977501958056');
fbq('track', 'PageView');
window.labTrack = function (event, data) { try { window.fbq && window.fbq('track', event, data || {}); } catch (e) { /* tracking never breaks the page */ } };

(function () {
    'use strict';

    // ── Currency ─────────────────────────────────────────────────────────────
    // Parts prices carry data-price-cad / data-price-from-cad / data-affirm-cad-total. In USD mode this swaps them for the
    // exact US price Shopify charges at checkout (its United States market), read from the Storefront API and cached for
    // 6 hours. Boutique services, shipping rates and anything inside [data-cad-only] always stay in CAD.
    // A visitor's first currency comes from where they are (US -> USD, everywhere else CAD); the switch overrides it.
    var CUR_KEY = 'theLab_currency', CUR_SET = 'theLab_currencyChosen', IDX_KEY = 'theLab_usdIndex', IDX_MS = 6 * 36e5;
    var SF_URL = 'https://xr6pmx-y0.myshopify.com/api/2024-01/graphql.json', SF_TOKEN = '661b1009a0d85bfadfce9c52fcb3d87f';
    function readCurrency() { try { return localStorage.getItem(CUR_KEY) === 'USD' ? 'USD' : 'CAD'; } catch (e) { return 'CAD'; } }
    window.labCurrency = readCurrency;
    var cadOnlyPage = /^\/(boutique|shipping|contact)/.test(location.pathname) || location.pathname.indexOf('-success') > -1;
    function cadOnly(el) { return cadOnlyPage || !!(el.closest && el.closest('[data-cad-only]')); }

    // US price index: variant id -> [CAD, USD], both straight from Shopify
    var idx = null, idxLoading = null;
    function readIdx() {
        try { var c = JSON.parse(localStorage.getItem(IDX_KEY) || 'null'); return c && Date.now() - c.at < IDX_MS ? c : null; } catch (e) { return null; }
    }
    async function fetchPrices(country) {
        var out = {}, after = null, more = true;
        while (more) {
            var q = 'query($a:String) @inContext(country:' + country + ') { products(first:250, after:$a) { pageInfo { hasNextPage endCursor } nodes { variants(first:100) { nodes { id price { amount } } } } } }';
            var r = await fetch(SF_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Shopify-Storefront-Access-Token': SF_TOKEN }, body: JSON.stringify({ query: q, variables: { a: after } }) });
            var j = await r.json(), page = j.data && j.data.products;
            if (!page) throw new Error('prices');
            page.nodes.forEach(function (p) { p.variants.nodes.forEach(function (v) { out[v.id] = parseFloat(v.price.amount); }); });
            more = page.pageInfo.hasNextPage; after = page.pageInfo.endCursor;
        }
        return out;
    }
    function buildIdx(c) {
        var byCad = {}, ratios = [];
        Object.keys(c.v).forEach(function (id) {
            var cad = c.v[id][0], usd = c.v[id][1], k = cad.toFixed(2);
            byCad[k] = byCad[k] === undefined || byCad[k] === usd ? usd : null; // null: same CAD price, different USD prices
            if (cad >= 50) ratios.push(usd / cad);
        });
        ratios.sort(function (a, b) { return a - b; });
        return { v: c.v, byCad: byCad, rate: ratios.length ? ratios[Math.floor(ratios.length / 2)] : null };
    }
    function loadIdx() {
        if (idx) return Promise.resolve(idx);
        var c = readIdx();
        if (c) { idx = buildIdx(c); return Promise.resolve(idx); }
        if (!idxLoading) idxLoading = Promise.all([fetchPrices('CA'), fetchPrices('US')]).then(function (r) {
            var v = {};
            Object.keys(r[1]).forEach(function (id) { if (r[0][id] != null) v[id] = [r[0][id], r[1][id]]; });
            var c2 = { at: Date.now(), v: v };
            try { localStorage.setItem(IDX_KEY, JSON.stringify(c2)); } catch (e) { /* full or unavailable */ }
            idx = buildIdx(c2);
            return idx;
        }).catch(function () { idxLoading = null; return null; });
        return idxLoading;
    }
    // The US price for a CAD amount: the variant's own US price, else the US price of any product at that CAD price,
    // else Shopify's current rate (sale prices and totals). null = not ready, keep CAD.
    window.labUsd = function (cad, variantId) {
        if (!idx || isNaN(cad)) return null;
        if (variantId && idx.v[variantId]) return idx.v[variantId][1];
        var hit = idx.byCad[Number(cad).toFixed(2)];
        if (hit != null) return hit;
        return idx.rate ? Math.round(cad * idx.rate * 100) / 100 : null;
    };
    var fmt = function (n) { return '$' + Number(n).toFixed(2); };

    function paint(c) {
        document.querySelectorAll('[data-cur]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-cur') === c)); });
        document.querySelectorAll('[data-cur-toggle]').forEach(function (b) {
            b.textContent = c; b.setAttribute('aria-label', 'Prices in ' + c + '. Switch to ' + (c === 'USD' ? 'CAD' : 'USD'));
        });
        var conv = function (el, cad) {
            if (c !== 'USD' || cadOnly(el)) return { n: cad, cur: 'CAD' };
            var items = el.getAttribute('data-price-items'), usd;
            if (items) { // a cart total is the sum of each line's own US price, as checkout adds it up
                usd = 0;
                items.split(',').forEach(function (it) {
                    var a = it.split(':'), u = window.labUsd(parseFloat(a[1]), a[0]);
                    usd = usd == null || u == null ? null : usd + u * (parseInt(a[2], 10) || 1);
                });
            } else usd = window.labUsd(cad, el.getAttribute('data-variant-id'));
            return usd == null ? { n: cad, cur: 'CAD' } : { n: usd, cur: 'USD' };
        };
        document.querySelectorAll('[data-price-cad]').forEach(function (el) {
            var cad = parseFloat(el.getAttribute('data-price-cad'));
            if (isNaN(cad)) return;
            var p = conv(el, cad), off = parseFloat(el.getAttribute('data-price-off'));
            // a sale price taken off at checkout: Shopify takes the % off that currency's own price
            if (!isNaN(off)) p.n = Math.round(p.n * (100 - off)) / 100;
            el.textContent = fmt(p.n) + ' ' + p.cur;
        });
        document.querySelectorAll('[data-price-from-cad]').forEach(function (el) {
            var cad = parseFloat(el.getAttribute('data-price-from-cad'));
            if (!isNaN(cad)) { var p = conv(el, cad); el.textContent = 'From ' + fmt(p.n) + ' ' + p.cur; }
        });
        document.querySelectorAll('[data-affirm-cad-total]').forEach(function (el) {
            var base = parseFloat(el.getAttribute('data-affirm-cad-total'));
            if (isNaN(base)) return;
            var p = conv(el, base), total = p.n * 1.12; // estimated tax, matches checkout
            if (base >= 50 && base < 1000) el.innerHTML = 'Pay in 4 installments of <strong>' + fmt(total / 4) + ' ' + p.cur + '</strong> with';
            else if (base >= 1000) el.innerHTML = 'Pay in monthly installments as low as <strong>' + fmt(total / 24) + ' ' + p.cur + '/mo</strong> with';
        });
        try { document.dispatchEvent(new CustomEvent('lab:currency', { detail: c })); } catch (e) { /* old browsers */ }
    }

    window.setCurrency = function (c, auto) {
        c = c === 'USD' ? 'USD' : 'CAD';
        try { localStorage.setItem(CUR_KEY, c); if (!auto) localStorage.setItem(CUR_SET, '1'); } catch (e) { /* storage unavailable */ }
        paint(c);
        if (c === 'USD' && !idx) loadIdx().then(function () { if (readCurrency() === 'USD') paint('USD'); });
    };

    // First visit: pick the currency from the visitor's country (Vercel geo, /api/geo). Never overrides a choice.
    function autoCurrency() {
        var chosen = false;
        try { chosen = !!localStorage.getItem(CUR_SET) || !!localStorage.getItem('theLab_geoDone'); } catch (e) { return; }
        if (chosen) return;
        fetch('/api/geo', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : {}; }).then(function (g) {
            try { localStorage.setItem('theLab_geoDone', '1'); } catch (e) { /* storage unavailable */ }
            if (g && g.country === 'US') { window.setCurrency('USD', true); showUsNote(); }
        }).catch(function () { /* stays CAD */ });
    }
    function showUsNote() {
        if (cadOnlyPage || document.getElementById('cur-note')) return;
        var hdr = document.getElementById('site-header');
        if (!hdr) return;
        var n = document.createElement('div');
        n.id = 'cur-note'; n.className = 'cur-note'; n.setAttribute('role', 'status');
        n.innerHTML = '<p>Shopping from the US? Parts prices are in USD, the same price you pay at checkout.</p>' +
            '<button type="button" data-cur="CAD">Switch to CAD</button><button type="button" class="cur-note-x" aria-label="Close">&times;</button>';
        hdr.insertAdjacentElement('afterend', n);
        n.addEventListener('click', function (e) { if (e.target.closest('button')) n.remove(); });
    }

    // slides a step's content in from the side you are going (CSS .step-in): dir 1 = forward (from the right),
    // -1 = back (from the left), 0 = fade only. Skipped for reduced motion.
    window.labStepX = function (dir) { return dir > 0 ? '28px' : dir < 0 ? '-28px' : '0px'; };
    window.labStepIn = function (els, dir) {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        [].forEach.call(els, function (e) { e.style.setProperty('--step-x', window.labStepX(dir || 0)); e.classList.remove('step-in'); void e.offsetWidth; e.classList.add('step-in'); });
    };

    // Spring with no bounce that keeps the release velocity (like Motion's
    // animate(x, 0, { type: "spring", duration: 0.5, bounce: 0, velocity })). Critically damped.
    // from: start offset (px), velocity: px/s, set(x) is called every frame. Returns a stop function.
    window.labSpring = function (from, velocity, set, done) {
        var w = 2 * Math.PI / 0.5, t0 = 0, id = 0, b = velocity + w * from;
        function frame(now) {
            if (!t0) t0 = now;
            var t = (now - t0) / 1000, e = Math.exp(-w * t), x = (from + b * t) * e, v = (b - w * (from + b * t)) * e;
            if (Math.abs(x) < 0.3 && Math.abs(v) < 20) { set(0); if (done) done(); return; }
            set(x); id = requestAnimationFrame(frame);
        }
        id = requestAnimationFrame(frame);
        return function () { cancelAnimationFrame(id); };
    };

    // Carousels: a swipe past the first or last slide stretches with resistance that grows the further you pull,
    // then springs back with the release velocity. Native scrolling is untouched in between.
    window.labEdgePull = function (track) {
        if (!track || track.labEdgePull || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        track.labEdgePull = true;
        if (track.parentElement) track.parentElement.style.overflowX = 'clip';
        var x0 = 0, y0 = 0, axis = null, base = null, edge = 0, off = 0, stop = null, trail = [];
        var put = function (x) { off = x; track.style.transform = x ? 'translate3d(' + x.toFixed(2) + 'px,0,0)' : ''; };
        // iOS-style rubber band: 1:1 at first, harder the further you go, never past the track width
        var C = 0.55, W = function () { return track.clientWidth || 1; };
        var band = function (d) { var w = W(); return Math.sign(d) * (1 - 1 / (Math.abs(d) * C / w + 1)) * w; };
        var unband = function (y) { var w = W(), r = Math.min(Math.abs(y) / w, 0.99); return Math.sign(y) * (w / C) * (1 / (1 - r) - 1); };
        track.addEventListener('touchstart', function (e) {
            if (e.touches.length !== 1) return;
            if (stop) { stop(); stop = null; }
            x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; axis = null; base = null; trail = [];
        }, { passive: true });
        track.addEventListener('touchmove', function (e) {
            if (e.touches.length !== 1) return;
            var x = e.touches[0].clientX, dx = x - x0, dy = e.touches[0].clientY - y0;
            if (!axis) { if (Math.abs(dx) + Math.abs(dy) < 6) return; axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; }
            if (axis !== 'x') return;
            if (base === null) {
                var max = track.scrollWidth - track.clientWidth;
                edge = off > 0 || (!off && track.scrollLeft <= 0 && dx > 0) ? 1 : off < 0 || (!off && track.scrollLeft >= max - 1 && dx < 0) ? -1 : 0;
                if (!edge) return;
                base = x - unband(off);   // picks up where an interrupted spring-back left off
            }
            var pull = x - base;
            if (pull * edge < 0) { put(0); base = null; trail = []; return; }   // pushed back inside: native scroll takes over
            put(band(pull));
            trail.push([e.timeStamp, off]); if (trail.length > 6) trail.shift();
        }, { passive: true });
        var release = function () {
            if (!off) { base = null; return; }
            var v = 0, a = trail[0], z = trail[trail.length - 1];
            if (a && z && z[0] - a[0] > 0) v = (z[1] - a[1]) / ((z[0] - a[0]) / 1000);
            base = null; trail = [];
            stop = window.labSpring(off, v, put, function () { stop = null; });
        };
        track.addEventListener('touchend', release, { passive: true });
        track.addEventListener('touchcancel', release, { passive: true });
    };

    // Header-aware smooth scroll: use this everywhere instead of raw scrollIntoView so step changes land in the right place.
    // Phones: the header slides away on the way down, so a step lands with its heading 12px from the top of the screen and the
    // header is held away while the page moves (going Back would otherwise bring it back over the heading). Near the top of the
    // page, on wide screens and with reduced motion the header stays, so the heading lands just below it.
    // Without force it only moves when the element is hidden or far down the screen.
    // force (step changes in walkthroughs and forms): always bring the step's heading to the top, so the new choices and Next are in view.
    var headerHoldUntil = 0;
    window.labScrollTo = function (el, force) {
        if (!el) return;
        var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        var phone = window.matchMedia('(max-width:767px)').matches;
        var hdr = document.getElementById('site-header');
        var hdrH = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--header-h'), 10) || 0;
        var rect = el.getBoundingClientRect();
        var away = phone && !calm && hdr && (rect.top + window.scrollY - 12) >= 120;
        var pad = away ? 12 : hdrH + 16;

        if (force ? Math.abs(rect.top - pad) < 8 : (rect.top >= pad && rect.top < window.innerHeight * 0.75)) return;

        if (away) { headerHoldUntil = Date.now() + 1000; hdr.classList.add('is-away'); }
        var top = Math.max(0, rect.top + window.scrollY - pad);
        try { window.scrollTo({ top: top, behavior: calm ? 'instant' : 'smooth' }); }
        catch (e) { window.scrollTo(0, top); }
    };
    function headerHeld() { return Date.now() < headerHoldUntil; }

    document.addEventListener('DOMContentLoaded', function () {
        // keep --header-h equal to the sticky header's real height (it changes with screen size) so scrolls land below it
        var hdr = document.getElementById('site-header');
        if (hdr) {
            var setH = function () { document.documentElement.style.setProperty('--header-h', hdr.offsetHeight + 'px'); };
            setH();
            if (window.ResizeObserver) new ResizeObserver(setH).observe(hdr); else window.addEventListener('resize', setH);
        }

        // phones: the header slides away on the way down and comes back on the way up (CSS .is-away); it stays put near the top,
        // while the menu or search is open, while it holds focus, and for reduced motion
        if (hdr && window.matchMedia) {
            var phone = window.matchMedia('(max-width:767px)'), calm = window.matchMedia('(prefers-reduced-motion: reduce)');
            var lastY = window.scrollY, pending = false;
            var settle = function () {
                pending = false;
                var y = window.scrollY, dy = y - lastY;
                var menuOpen = document.getElementById('mob-menu') && !document.getElementById('mob-menu').hidden;
                if (headerHeld() && y >= 120) { hdr.classList.add('is-away'); lastY = y; return; } // a step change is moving the page (labScrollTo)
                var pinned = !phone.matches || calm.matches || y < 120 || menuOpen || hdr.contains(document.activeElement) || document.querySelector('.site-search.is-open');
                if (pinned) hdr.classList.remove('is-away');
                else if (dy > 6) hdr.classList.add('is-away');
                else if (dy < -6) hdr.classList.remove('is-away');
                if (Math.abs(dy) > 6 || pinned) lastY = y;
            };
            window.addEventListener('scroll', function () { if (!pending) { pending = true; requestAnimationFrame(settle); } }, { passive: true });
            hdr.addEventListener('focusin', function () { hdr.classList.remove('is-away'); });
        }

        // apply the saved currency to static prices and set the toggle state
        if (document.querySelector('[data-cur],[data-price-cad],[data-price-from-cad]')) window.setCurrency(readCurrency(), true);
        autoCurrency();
        document.addEventListener('click', function (e) {
            var b = e.target.closest && e.target.closest('[data-cur]');
            if (b) window.setCurrency(b.getAttribute('data-cur'));
            var t = e.target.closest && e.target.closest('[data-cur-toggle]');
            if (t) window.setCurrency(readCurrency() === 'USD' ? 'CAD' : 'USD');
        });

        // ── Mobile menu ──────────────────────────────────────────────────────
        var btn = document.getElementById('mob-btn'), menu = document.getElementById('mob-menu');
        function setMenu(open) {
            if (!btn || !menu) return;
            menu.hidden = !open;
            btn.setAttribute('aria-expanded', String(open));
            btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
        }
        if (btn && menu) {
            btn.addEventListener('click', function () { setMenu(menu.hidden); });
            menu.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
            window.matchMedia('(min-width:1024px)').addEventListener('change', function (q) { if (q.matches) setMenu(false); });
        }
        document.addEventListener('keydown', function (e) {
            if (e.key !== 'Escape') return;
            if (menu && !menu.hidden) { setMenu(false); if (btn) btn.focus(); }
            var open = document.querySelector('.site-nav-item:focus-within');
            if (open && document.activeElement && open.contains(document.activeElement)) document.activeElement.blur();
        });

        // ── Current page ─────────────────────────────────────────────────────
        var p = location.pathname;
        var key = p.indexOf('/boutique') === 0 ? 'boutique' : p.indexOf('/gridiron') === 0 ? 'gridiron' : p.indexOf('/store') === 0 ? 'store' : p.indexOf('/about') === 0 ? 'about' : (p.indexOf('/contact') === 0 || p.indexOf('-success') > -1) ? 'contact' : '';
        if (key) document.querySelectorAll('.site-nav-link[data-nav="' + key + '"]').forEach(function (a) { a.setAttribute('aria-current', 'page'); });

        // ── Cart ─────────────────────────────────────────────────────────────
        // store.js owns the cart drawer on store pages; elsewhere show the count from storage and send the click to the store.
        var cartBtn = document.getElementById('cart-btn'), badge = document.getElementById('cart-count');
        if (badge && typeof window.updateCartUI !== 'function') {
            try {
                var items = JSON.parse(localStorage.getItem('lab_cart') || '[]');
                var n = items.reduce(function (s, i) { return s + (i.quantity || 0); }, 0);
                badge.textContent = n;
                badge.classList.toggle('hidden', n === 0);
            } catch (e) { /* storage unavailable or unreadable */ }
        }
        if (cartBtn) cartBtn.addEventListener('click', function () {
            if (typeof window.openCart !== 'function') location.href = '/store/catalog/?cart=1';
        });
    });

    // ── First touch ──────────────────────────────────────────────────────────
    // Remembers, for 30 days, where a visitor first came from (Instagram, Facebook, Google) so intake.js can send it
    // with the form and the CRM can say which channel each lead started on. Direct visits store nothing, so a later
    // real touch is still recorded. Nothing personal is kept: a channel, a campaign name and a landing path.
    var TOUCH_KEY = 'theLab_firstTouch', TOUCH_MS = 30 * 864e5;
    var CHANNELS = { instagram: 'Instagram', facebook: 'Facebook', google: 'Google' };
    function touchChannel(q, host) {
        var src = (q.get('utm_source') || '').toLowerCase();
        if (/instagram|^ig$/.test(src) || /(^|\.)instagram\.com$/.test(host)) return 'instagram';
        if (/facebook|^fb$|^meta$/.test(src) || /(^|\.)(facebook|fb)\.com$/.test(host) || q.get('fbclid')) return 'facebook';
        if (src === 'google' || q.get('gclid') || /(^|\.)google\.[a-z.]+$/.test(host)) return 'google';
        return '';
    }
    function recordTouch() {
        try {
            var saved = JSON.parse(localStorage.getItem(TOUCH_KEY) || 'null');
            if (saved && Date.now() - saved.at < TOUCH_MS) return;
            var host = '';
            try { host = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, '') : ''; } catch (e) { /* bad referrer */ }
            if (host === location.hostname.replace(/^www\./, '')) return; // moving around the site is not a new visit
            var q = new URLSearchParams(location.search), channel = touchChannel(q, host);
            if (!channel) return;
            localStorage.setItem(TOUCH_KEY, JSON.stringify({
                at: Date.now(), channel: channel, label: CHANNELS[channel],
                campaign: (q.get('utm_campaign') || '').slice(0, 60), landing: location.pathname,
            }));
        } catch (e) { /* storage unavailable */ }
    }
    window.labFirstTouch = function () {
        try {
            var t = JSON.parse(localStorage.getItem(TOUCH_KEY) || 'null');
            return t && Date.now() - t.at < TOUCH_MS ? { channel: t.channel, label: t.label, campaign: t.campaign, landing: t.landing } : null;
        } catch (e) { return null; }
    };
    recordTouch();

    // ── Referral tag ─────────────────────────────────────────────────────────
    // A partner link (?ref=nw&kw=L5P) is remembered for 90 days. The first tag sticks: a later visit, tagged or not,
    // never replaces it. Checkout, the forms and the booking calendar pass it on so the CRM can credit the sale.
    // It never changes a price.
    var REF_KEY = 'theLab_ref', REF_MS = 90 * 864e5;
    function readRef() {
        try {
            var r = JSON.parse(localStorage.getItem(REF_KEY) || 'null');
            return r && Date.now() - r.at < REF_MS ? r : null;
        } catch (e) { return null; }
    }
    try {
        var rq = new URLSearchParams(location.search), code = (rq.get('ref') || '').toLowerCase();
        if (/^[a-z0-9]{1,20}$/.test(code) && !readRef()) {
            localStorage.setItem(REF_KEY, JSON.stringify({ code: code, kw: (rq.get('kw') || '').replace(/[^\w-]/g, '').slice(0, 40), at: Date.now() }));
        }
    } catch (e) { /* storage unavailable */ }
    window.labReferral = function () {
        var r = readRef();
        return r ? { code: r.code, keyword: r.kw || '', at: new Date(r.at).toISOString() } : null;
    };
    // One line for emails to the shop: "nw (keyword L5P, first visit 2026-11-19)"
    window.labReferralText = function () {
        var r = window.labReferral();
        return r ? r.code + ' (' + (r.keyword ? 'keyword ' + r.keyword + ', ' : '') + 'first visit ' + r.at.slice(0, 10) + ')' : '';
    };

    // ── Section links land on their section ──────────────────────────────────
    // A link like /boutique/detailing/#maintenance must put the top of that section just under the sticky header.
    // The browser jumps once, early, and then reviews, photos and price blocks fill in above and push the section
    // away (or the page is still too short to jump at all, as on /contact/). So we hold the section in place until
    // the page stops moving, and let go the moment the visitor scrolls, taps, clicks or types.
    // A hash with no element of its own can point at a block with data-land-for="name other": /contact/#build
    // lands on the form, /reviews/#detailing on the review wall.
    (function () {
        var events = ['wheel', 'touchstart', 'keydown', 'mousedown'];
        var job = null;
        function target(hash) {
            var el = document.getElementById(hash);
            if (!el) { try { el = document.querySelector('[data-land-for~="' + CSS.escape(hash) + '"]'); } catch (e) { el = null; } }
            return el;
        }
        function land(hash) {
            if (job) job.stop();
            var me = { done: false };
            var since = Date.now(), began = since, last = '';
            var stop = me.stop = function () {
                if (me.done) return;
                me.done = true; clearInterval(timer);
                events.forEach(function (t) { removeEventListener(t, stop, true); });
                if (job === me) job = null;
            };
            function place() {
                var el = target(hash);
                if (!el || !el.getClientRects().length) return '';
                var pad = (parseInt(getComputedStyle(document.documentElement).getPropertyValue('--header-h'), 10) || 0) + 16;
                var off = el.getBoundingClientRect().top - pad;
                if (Math.abs(off) > 1) {
                    try { window.scrollTo({ top: window.scrollY + off, behavior: 'instant' }); }
                    catch (e) { window.scrollTo(0, window.scrollY + off); }
                }
                return Math.round(el.getBoundingClientRect().top) + ':' + document.documentElement.scrollHeight;
            }
            function tick() {
                if (me.done) return;
                var now = Date.now(), state = place();
                if (state !== last) { last = state; since = now; }
                // done once the page has loaded and nothing has moved for 1.5 s; never hold on for more than 10 s
                if ((document.readyState === 'complete' && state && now - since > 1500) || now - began > 10000) stop();
            }
            events.forEach(function (t) { addEventListener(t, stop, { capture: true, passive: true }); });
            var timer = setInterval(tick, 100);
            job = me;
            tick();
        }
        function hashNow() {
            var h = (location.hash || '').slice(1);
            try { h = decodeURIComponent(h); } catch (e) { /* keep raw */ }
            return h && h !== 'main' && h.charAt(0) !== '!' ? h : '';
        }
        var nav = window.performance && performance.getEntriesByType ? performance.getEntriesByType('navigation')[0] : null;
        var first = hashNow();
        // back and forward return people to where they were, so only a fresh visit or a reload lands on the section
        if (first && !(nav && nav.type === 'back_forward')) {
            if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { land(first); });
            else land(first);
        }
        // same-page links: the browser handles ids itself; we step in for names that point at a data-land-for block
        addEventListener('hashchange', function () {
            var h = hashNow();
            if (h && !document.getElementById(h) && target(h)) land(h);
        });
        window.labLandOnHash = function () { var h = hashNow(); if (h) land(h); };
    })();

    // ── Chat button steps aside for step buttons ─────────────────────────────
    // While a walkthrough's or form's Back/Next bar is on screen, the floating Text us button fades out so it never sits on Next.
    (function () {
        function init() {
            var bars = document.querySelectorAll('.wz-nav, .lf-nav, .db-nav-main');
            if (!bars.length || !window.IntersectionObserver) return;
            var seen = new Set();
            var io = new IntersectionObserver(function (es) {
                es.forEach(function (e) { if (e.isIntersecting) seen.add(e.target); else seen.delete(e.target); });
                document.body.classList.toggle('steps-on', seen.size > 0);
            });
            bars.forEach(function (b) { io.observe(b); });
        }
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
        else init();
    })();

    // ── Drawers that open on wide screens ────────────────────────────────────
    // <details data-open-wide> (and the footer's link groups, .site-fcol) start closed on phones, so the page shows more
    // at a glance, and open from 768px up where there is room. The footer groups are plain columns on wide screens.
    (function () {
        var wide = matchMedia('(min-width:768px)');
        function drawers() { return document.querySelectorAll('.site-fcol, details[data-open-wide]'); }
        function sync() { drawers().forEach(function (d) { d.open = wide.matches; }); }
        function init() {
            sync();
            document.querySelectorAll('.site-fcol > summary').forEach(function (s) {
                s.addEventListener('click', function (e) { if (wide.matches) e.preventDefault(); });
            });
            if (wide.addEventListener) wide.addEventListener('change', sync);
        }
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
        else init();
    })();
})();

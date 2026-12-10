// Tap-to-view drawers for phones and iPads (see "Drawers" in DESIGN-RULES.md).
// Desktop markup is never touched: every drawer is built here when the screen is small or touch, and taken apart again when it is not.
// Nothing is removed from the page, so search engines and no-JS visitors still get all of it.
(function () {
    'use strict';
    var PHONE = matchMedia('(max-width:767.98px)');
    var TOUCH = matchMedia('(max-width:1023.98px), (hover:none) and (pointer:coarse) and (max-width:1400px)'); // phones and every iPad
    var uid = 0;
    var undo = [];      // how to put the page back, newest last
    var drawers = [];   // { btn, panel, set }

    function el(tag, cls) { var n = document.createElement(tag); if (cls) n.className = cls; return n; }
    function all(sel, root) { return [].slice.call((root || document).querySelectorAll(sel)); }
    function button(cls, text) {
        var b = el('button', cls);
        b.type = 'button';
        if (text) { var s = el('span'); s.textContent = text; b.appendChild(s); }
        return b;
    }

    // wrap nodes (siblings, in order) in a panel that `btn` opens and closes
    function drawer(btn, nodes, open) {
        var panel = el('div', 'tv-panel');
        var inner = el('div', 'tv-inner');
        panel.id = 'tv-' + (++uid);
        panel.appendChild(inner);
        nodes[0].parentNode.insertBefore(panel, nodes[0]);
        nodes.forEach(function (n) { inner.appendChild(n); });
        btn.setAttribute('aria-controls', panel.id);
        function set(on) {
            btn.setAttribute('aria-expanded', String(on));
            panel.toggleAttribute('data-open', on);
        }
        set(!!open);
        btn.addEventListener('click', function (e) {
            e.stopPropagation(); // some drawers sit inside a tappable card
            set(btn.getAttribute('aria-expanded') !== 'true');
        });
        var d = { btn: btn, panel: panel, set: set };
        drawers.push(d);
        undo.push(function () {
            while (inner.firstChild) panel.parentNode.insertBefore(inner.firstChild, panel);
            panel.remove();
            drawers.splice(drawers.indexOf(d), 1);
        });
        return d;
    }

    // a heading becomes the row you tap
    function row(h, nodes, open) {
        nodes = nodes.filter(Boolean);
        if (!h || !nodes.length || h.querySelector('.tv-head')) return;
        var b = button('tv-head');
        var label = el('span');
        while (h.firstChild) label.appendChild(h.firstChild);
        b.appendChild(label);
        h.appendChild(b);
        h.classList.add('tv-h');
        undo.push(function () {
            while (label.firstChild) h.insertBefore(label.firstChild, b);
            b.remove();
            h.classList.remove('tv-h');
        });
        return drawer(b, nodes, open);
    }

    // a labelled "What's included +" line above the detail it opens
    function more(text, nodes) {
        nodes = nodes.filter(Boolean);
        if (!nodes.length || nodes[0].closest('.tv-panel')) return;
        var b = button('tv-more', text);
        nodes[0].parentNode.insertBefore(b, nodes[0]);
        undo.push(function () { b.remove(); });
        return drawer(b, nodes);
    }

    // long lists: show the first few, then step through the rest
    function limit(box, n, step, text) {
        if (!box || box.nextElementSibling && box.nextElementSibling.matches('.tv-show')) return;
        var kids = [].slice.call(box.children);
        if (kids.length <= n + 1) return;
        var b = button('tv-show btn btn-ghost');
        function paint(upTo) {
            kids.forEach(function (k, i) { k.classList.toggle('tv-off', i >= upTo); });
            var left = kids.length - upTo;
            b.hidden = left <= 0;
            b.textContent = text(Math.min(step, left), kids.length);
            clamp(box);
        }
        var at = n;
        paint(at);
        b.addEventListener('click', function () {
            var first = kids[at];
            at += step;
            paint(at);
            if (window.labStepIn) window.labStepIn(kids.slice(at - step, at), 0);
            if (b.hidden) { first.setAttribute('tabindex', '-1'); first.focus({ preventScroll: true }); }
        });
        box.insertAdjacentElement('afterend', b);
        undo.push(function () { kids.forEach(function (k) { k.classList.remove('tv-off'); }); b.remove(); });
    }

    // review text that is cut off with "..." gets a Read more; nobody should have to leave for Google to finish a sentence
    function clamp(root) {
        all('.rv-text, .rv-reply-text', root).forEach(function (t) {
            if (t.tvDone || !t.offsetParent) return;
            t.classList.add('tv-clamp');
            if (t.scrollHeight <= t.clientHeight + 2) { t.tvDone = true; return; }
            t.tvDone = true;
            var b = button('tv-read', 'Read more');
            b.setAttribute('aria-expanded', 'false');
            b.addEventListener('click', function () {
                var on = t.classList.toggle('tv-full');
                b.firstChild.textContent = on ? 'Show less' : 'Read more';
                b.setAttribute('aria-expanded', String(on));
            });
            t.insertAdjacentElement('afterend', b);
            undo.push(function () { b.remove(); });
        });
    }
    function unclamp() { all('.tv-clamp').forEach(function (t) { t.classList.remove('tv-clamp', 'tv-full'); t.tvDone = false; }); }

    function after(node, stop) {
        var out = [];
        for (var n = node.nextElementSibling; n && !(stop && n.matches(stop)); n = n.nextElementSibling) out.push(n);
        return out;
    }

    // builder cards: the card stays the "pick me" button, its list goes in a drawer under it (a button inside a button is not allowed)
    function films(root) {
        all('.film:not(.light-card)', root).forEach(function (card) {
            var list = card.querySelector('.checks');
            if (!list || card.closest('.tv-card')) return;
            var shell = el('div', 'tv-card');
            var b = button('tv-more', "What's included");
            var label = card.querySelector('.tier-label');
            b.setAttribute('aria-label', "What's included: " + card.querySelector('.film-name').textContent);
            card.parentNode.insertBefore(shell, card);
            shell.appendChild(card);
            shell.appendChild(b);
            var desc = card.querySelector('.tier-desc');
            if (desc && desc.textContent.length < 90) desc = null; // one-liners stay on the card
            var parts = [desc, label, list].filter(Boolean);
            parts.forEach(function (p) { shell.appendChild(p); });
            undo.push(function () {
                parts.forEach(function (p) { card.appendChild(p); });
                b.remove();
                if (shell.parentNode) { shell.parentNode.insertBefore(card, shell); shell.remove(); }
            });
            drawer(b, parts);
        });
    }

    function reviews() {
        all('[data-reviews].is-live').forEach(function (root) {
            var list = root.querySelector('.rv-list');
            var wall = root.querySelector('.rv-wall');
            if (list) limit(list, 2, 99, function (k) { return 'Show ' + k + ' more reviews'; });
            if (wall) {
                var old = wall.nextElementSibling;
                if (old && old.matches('.tv-show')) old.remove(); // a filter was tapped: start the count again
                limit(wall, 8, 10, function (k) { return 'Show ' + k + ' more reviews'; });
            }
            clamp(root);
        });
    }

    function build() {
        var phone = PHONE.matches;
        document.documentElement.classList.add('tv-on');

        // every page
        if (phone) all('.site-footer-grid > div:not(.site-footer-brand)').forEach(function (g) { row(g.querySelector('.site-footer-h'), [g.querySelector('ul')]); });
        reviews();

        // builders
        films(document);
        var incl = document.getElementById('rc-incl');
        if (incl) more("What's included", [incl]);
        // lighting cards already have an "About this" drawer: the list joins it
        all('.light-card').forEach(function (c) {
            var list = c.querySelector('.checks'), box = c.querySelector('details');
            if (!list || !box) return;
            box.insertBefore(list, box.querySelector('summary').nextSibling);
            undo.push(function () { c.insertBefore(list, box); });
        });

        // services
        if (phone) all('.spread-body').forEach(function (s) { more("What's included", [s.querySelector('.checks')]); });
        all('.plan').forEach(function (p) { more("What's included", [p.querySelector('.checks')]); });

        // policies: one row per section; the off-road, emissions and liability sections start open
        all('.doc').forEach(function (doc) {
            all('h2', doc).forEach(function (h) { row(h, after(h, 'h2'), /off-road|liability/i.test(h.textContent)); });
        });

        // about
        if (phone) all('.ab-timeline li').forEach(function (li, i) { row(li.querySelector('h3'), after(li.querySelector('h3')), i === 0); });

        // diesel: years live under each brand, and the Ford / Ram / Chevy tiles open theirs
        if (phone) all('.dx-brand').forEach(function (s) { row(s.querySelector('.dx-brand-h'), [s.querySelector('.dx-rows')]); });

        // gridiron
        if (document.querySelector('.gx-story')) {
            more('More about Gridiron', all('.gx-story > div > p:not(.gx-kick)').slice(1));
            var ss = document.querySelector('.gx-ss');
            if (ss) more('Specs and fitment', [ss.querySelector('.checks'), ss.querySelector('.gx-fits')]);
            if (phone) all('.gx-finish > div').forEach(function (d) { row(d.querySelector('h3'), after(d.querySelector('h3'))); });
            var w = document.querySelector('.gx-weights');
            if (w) { var wh = w.parentNode.querySelector('h3'); row(wh, after(wh)); }
            var ask = document.querySelector('.gx-ask');
            if (ask) row(ask.querySelector('h3'), [ask.querySelector('ul')]);
            var times = document.querySelector('.gx-times');
            if (times) more('Install times', [times.previousElementSibling, times]);
            limit(document.querySelector('.gx-trucks'), 4, 99, function (k, n) { return 'Show all ' + n + ' fitments'; });
            all('.gx-grid:not(.gx-grid--tall)').forEach(function (g) { limit(g, 4, 99, function (k, n) { return 'Show all ' + n + ' photos'; }); });
            if (phone) limit(document.querySelector('.gx-ss-shots'), 3, 99, function (k, n) { return 'Show all ' + n + ' photos'; });
            limit(document.querySelector('.gx-list'), 2, 99, function () { return 'Crate inspection, shipping and warranty'; });
        }
    }

    function tear() {
        unclamp();
        while (undo.length) undo.pop()();
        document.documentElement.classList.remove('tv-on');
    }

    // links that point into a closed drawer open it first, so the tap lands on the content
    function reveal(hash) {
        var id = (hash || '').replace('#', '');
        var t = id && document.getElementById(id);
        if (!t) return;
        drawers.forEach(function (d) {
            var own = d.panel.contains(t) || t.contains(d.btn) && (t.matches('.dx-brand') || t.matches('h2'));
            if (own) d.set(true);
        });
    }
    document.addEventListener('click', function (e) {
        var a = e.target.closest && e.target.closest('a[href*="#"]');
        if (a && a.pathname === location.pathname) reveal(a.hash);
    }, true);
    addEventListener('hashchange', function () { reveal(location.hash); });

    // printing shows everything
    addEventListener('beforeprint', tear);
    addEventListener('afterprint', start);

    var mode = '';
    function start() {
        var now = TOUCH.matches ? (PHONE.matches ? 'phone' : 'tablet') : '';
        if (now === mode && now && document.documentElement.classList.contains('tv-on')) return;
        tear();
        mode = now;
        if (now) { build(); reveal(location.hash); }
    }
    PHONE.addEventListener('change', start);
    TOUCH.addEventListener('change', start);
    start();

    // phones: while a walkthrough's Back / Next bar is on screen it owns the bottom corner, so the Text Us button steps aside
    var nav = document.querySelector('.wz-nav');
    if (nav && 'IntersectionObserver' in window) new IntersectionObserver(function (es) {
        document.documentElement.classList.toggle('tv-nav', es[es.length - 1].isIntersecting);
    }).observe(nav);

    // parts of the page that are drawn later: reviews load from a file, the detail builder redraws its levels
    if (window.MutationObserver) {
        all('[data-reviews]').forEach(function (r) { new MutationObserver(function () { if (mode) reviews(); }).observe(r, { childList: true, subtree: false, attributes: true, attributeFilter: ['class'] }); });
        var tiers = document.getElementById('tier-picks');
        if (tiers) new MutationObserver(function () { if (mode && !tiers.querySelector('.tv-card')) films(tiers); }).observe(tiers, { childList: true });
        document.addEventListener('click', function (e) { if (mode && e.target.closest('.rv-chip')) setTimeout(reviews, 0); });
    }
})();

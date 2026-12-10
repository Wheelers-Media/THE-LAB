// Customer reviews from Google and Facebook.
//
// /assets/data/reviews-all.json (committed) holds every Google review and Facebook recommendation,
// with the customer photos Google has for them. /assets/data/reviews.json is written on each deploy by
// tools/build_reviews.mjs from Google's Places API: when it is there, its live rating and count win, and
// any Google review in it that the archive does not have yet is added at the top.
//
// [data-reviews]        home page block: both scores, six reviews (photo reviews first), link to /reviews/.
// [data-reviews="all"]  the /reviews/ page: every review, source and service filters, photo lightbox.
// [data-reviews="detailing|tint|lighting|performance"]  a service page: only reviews that name that work
//                       (services[] in the archive), photo reviews first, link to /reviews/#<service>.
// If the archive cannot be loaded, the static fallback markup inside the section stays as it is.
// Review text is set with textContent, exactly as the customer wrote it.
(function () {
    var roots = document.querySelectorAll('[data-reviews]');
    if (!roots.length) return;

    var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

    function el(tag, cls, text) {
        var n = document.createElement(tag);
        if (cls) n.className = cls;
        if (text != null) n.textContent = text;
        return n;
    }

    function safeUrl(u) {
        return typeof u === 'string' && /^https:\/\//.test(u) ? u : '';
    }

    function link(href, cls, text, label) {
        var a = el('a', cls, text);
        a.href = href;
        if (/^https:/.test(href)) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
        if (label) a.setAttribute('aria-label', label);
        return a;
    }

    function stars(rating, cls) {
        var wrap = el('span', 'rv-stars' + (cls ? ' ' + cls : ''));
        wrap.setAttribute('role', 'img');
        wrap.setAttribute('aria-label', rating + ' out of 5 stars');
        for (var i = 1; i <= 5; i++) {
            var s = el('span', 'rv-star' + (rating >= i - 0.25 ? ' is-on' : ''), '★');
            s.setAttribute('aria-hidden', 'true');
            wrap.appendChild(s);
        }
        return wrap;
    }

    function monthYear(iso) {
        var m = /^(\d{4})-(\d{2})/.exec(iso || '');
        return m ? MONTHS[+m[2] - 1] + ' ' + m[1] : '';
    }

    // Google photo URLs take a size suffix; ask for what the slot needs instead of the full upload.
    function sized(u, w, h) {
        u = safeUrl(u);
        if (!u || u.indexOf('googleusercontent.com/') < 0) return u;
        return u.replace(/=[^=\/]*$/, '') + '=w' + w + '-h' + h + '-k-no';
    }

    function norm(s) { return String(s || '').toLowerCase().replace(/\s+/g, ' ').trim(); }

    // ── data ──────────────────────────────────────────────
    function merge(all, live) {
        var d = { google: all.google, facebook: all.facebook, services: all.services || {}, reviews: all.reviews.slice() };
        if (live && live.rating > 0 && live.count > 0) {
            d.google = {
                rating: live.rating,
                count: Math.max(live.count, all.google.count),
                reviewsUrl: safeUrl(live.reviewsUrl) || all.google.reviewsUrl,
                writeUrl: safeUrl(live.writeUrl) || all.google.writeUrl
            };
            var known = {};
            all.reviews.forEach(function (r) { if (r.source === 'google') known[norm(r.author)] = 1; });
            var fresh = (live.reviews || []).filter(function (r) { return r.author && r.text && !known[norm(r.author)]; })
                .map(function (r) {
                    return { source: 'google', author: r.author, photo: r.photo, rating: r.rating, date: (r.published || '').slice(0, 10), text: r.text, images: [], reply: '', url: r.url, services: [] };
                });
            d.reviews = fresh.concat(d.reviews);
        }
        d.reviews.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
        d.total = d.google.count + d.facebook.count;
        return d;
    }

    // ── lightbox (one shared native dialog) ───────────────
    var box, boxImg, boxCap, boxSet = [], boxAt = 0;
    function openBox(set, at) {
        if (!box) {
            box = el('dialog', 'rv-box');
            box.setAttribute('aria-label', 'Customer photo');
            var close = el('button', 'rv-box-close', '×');
            close.type = 'button';
            close.setAttribute('aria-label', 'Close photo');
            close.onclick = function () { box.close(); };
            var prev = el('button', 'rv-box-nav rv-box-prev', '‹');
            prev.type = 'button';
            prev.setAttribute('aria-label', 'Previous photo');
            prev.onclick = function () { show(boxAt - 1, -1); };
            var next = el('button', 'rv-box-nav rv-box-next', '›');
            next.type = 'button';
            next.setAttribute('aria-label', 'Next photo');
            next.onclick = function () { show(boxAt + 1, 1); };
            boxImg = new Image();
            boxImg.alt = '';
            boxImg.referrerPolicy = 'no-referrer';
            boxCap = el('p', 'rv-box-cap');
            box.appendChild(boxImg);
            box.appendChild(boxCap);
            box.appendChild(prev);
            box.appendChild(next);
            box.appendChild(close);
            box.addEventListener('click', function (e) { if (e.target === box) box.close(); });
            box.addEventListener('keydown', function (e) {
                if (e.key === 'ArrowLeft') show(boxAt - 1, -1);
                if (e.key === 'ArrowRight') show(boxAt + 1, 1);
            });
            document.body.appendChild(box);
        }
        boxSet = set;
        show(at);
        box.classList.toggle('is-single', set.length < 2);
        if (!box.open) box.showModal();
    }
    // dir: 1 = next, -1 = previous; the new photo slides in from that side (motion rules)
    function show(i, dir) {
        boxAt = (i + boxSet.length) % boxSet.length;
        var p = boxSet[boxAt];
        boxImg.src = sized(p.src, 1400, 1400);
        boxImg.alt = p.alt;
        boxCap.textContent = p.alt;
        if (dir && window.labStepIn) window.labStepIn([boxImg, boxCap], dir);
    }

    // ── card ──────────────────────────────────────────────
    function card(r, full) {
        var isFb = r.source === 'facebook';
        var c = el('article', 'rv-card' + (full ? ' rv-card--full' : ''));
        c.dataset.source = r.source;

        var head = el('div', 'rv-who');
        var avatar = el('span', 'rv-avatar', (r.author || '?').charAt(0).toUpperCase());
        avatar.setAttribute('aria-hidden', 'true');
        var photo = safeUrl(r.photo);
        if (photo) {
            var img = new Image();
            img.alt = '';
            img.width = 44;
            img.height = 44;
            img.referrerPolicy = 'no-referrer';
            img.onload = function () { avatar.textContent = ''; avatar.appendChild(img); };
            img.src = photo;
        }
        head.appendChild(avatar);
        var meta = el('div', 'rv-meta');
        meta.appendChild(el('p', 'rv-name', r.author));
        var when = monthYear(r.date);
        if (when) meta.appendChild(el('p', 'rv-when', when));
        head.appendChild(meta);
        var badge = el('span', 'rv-badge rv-badge--' + r.source, isFb ? 'Facebook' : 'Google');
        head.appendChild(badge);
        c.appendChild(head);

        if (isFb) c.appendChild(el('p', 'rv-rec', 'Recommends THE LAB'));
        else c.appendChild(stars(r.rating || 5));

        c.appendChild(el('blockquote', 'rv-text', r.text));

        var imgs = (r.images || []).map(safeUrl).filter(Boolean);
        if (imgs.length) {
            var set = imgs.map(function (u, i) { return { src: u, alt: 'Photo from ' + r.author + "'s review" + (imgs.length > 1 ? ', ' + (i + 1) + ' of ' + imgs.length : '') }; });
            var strip = el('div', 'rv-photos');
            set.forEach(function (p, i) {
                var b = el('button', 'rv-photo');
                b.type = 'button';
                b.setAttribute('aria-label', 'Open ' + p.alt.charAt(0).toLowerCase() + p.alt.slice(1));
                var t = new Image();
                t.alt = '';
                t.width = 120;
                t.height = 120;
                t.loading = 'lazy';
                t.decoding = 'async';
                t.referrerPolicy = 'no-referrer';
                t.onerror = function () { b.remove(); if (!strip.children.length) strip.remove(); };
                t.src = sized(p.src, 240, 240);
                b.appendChild(t);
                b.onclick = function () { openBox(set, i); };
                strip.appendChild(b);
            });
            c.appendChild(strip);
        }

        if (full && r.reply) {
            var rep = el('div', 'rv-reply');
            rep.appendChild(el('p', 'rv-reply-h', 'Reply from THE LAB'));
            rep.appendChild(el('p', 'rv-reply-text', r.reply));
            c.appendChild(rep);
        }

        var src = el('p', 'rv-src');
        var u = safeUrl(r.url);
        var where = isFb ? 'Facebook' : 'Google';
        if (u) src.appendChild(link(u, 'rv-src-link', 'Read on ' + where, 'Read ' + r.author + "'s review on " + where));
        else src.textContent = where + ' review';
        c.appendChild(src);
        return c;
    }

    // ── score panel ───────────────────────────────────────
    function scores(d, homeCta) {
        var panel = el('div', 'rv-panel');
        var g = el('div', 'rv-score');
        g.appendChild(el('p', 'rv-src-h', 'Google'));
        var gRow = el('div', 'rv-score-row');
        gRow.appendChild(el('p', 'rv-num display', Number(d.google.rating).toFixed(1)));
        gRow.appendChild(stars(d.google.rating, 'rv-stars--lg'));
        g.appendChild(gRow);
        g.appendChild(el('p', 'rv-count', d.google.count + ' reviews'));
        panel.appendChild(g);

        var f = el('div', 'rv-score');
        f.appendChild(el('p', 'rv-src-h', 'Facebook'));
        var fRow = el('div', 'rv-score-row');
        fRow.appendChild(el('p', 'rv-num display', d.facebook.recommendPercent + '%'));
        fRow.appendChild(el('p', 'rv-rec-lg', 'recommend'));
        f.appendChild(fRow);
        f.appendChild(el('p', 'rv-count', d.facebook.count + ' reviews'));
        panel.appendChild(f);

        var cta = el('div', 'rv-cta btns');
        if (homeCta) cta.appendChild(link('/reviews/', 'btn btn-primary', 'Read all ' + d.total + ' reviews'));
        var w = safeUrl(d.google.writeUrl);
        if (w) cta.appendChild(link(w, 'btn btn-ghost', 'Leave a Google review'));
        panel.appendChild(cta);
        return panel;
    }

    // On phones the review list is a sideways shelf (lab.css); keyboard users can scroll it once focused.
    function shelf(list) {
        list.setAttribute('role', 'region');
        list.setAttribute('aria-label', 'Customer reviews, scroll sideways for more');
        list.tabIndex = 0;
        return list;
    }

    // ── home block ────────────────────────────────────────
    function pick(d, n) {
        var withPhotos = d.reviews.filter(function (r) { return (r.images || []).length; });
        var out = withPhotos.slice(0, 4);
        var rest = d.reviews.filter(function (r) { return out.indexOf(r) < 0 && r.text.length >= 70; });
        // alternate sources so both show
        var lastFb = out.length && out[out.length - 1].source === 'facebook';
        while (out.length < n && rest.length) {
            var want = lastFb ? 'google' : 'facebook';
            var i = rest.findIndex(function (r) { return r.source === want; });
            if (i < 0) i = 0;
            var r = rest.splice(i, 1)[0];
            out.push(r);
            lastFb = r.source === 'facebook';
        }
        return out;
    }

    function renderHome(root, d) {
        var heading = root.querySelector('h2');
        var list = el('div', 'rv-list');
        pick(d, 6).forEach(function (r) { list.appendChild(card(r, false)); });
        var grid = el('div', 'rv-grid');
        grid.appendChild(scores(d, true));
        grid.appendChild(shelf(list));
        if (list.children.length > 1) grid.appendChild(el('p', 'rv-hint', 'Swipe for more reviews'));
        root.textContent = '';
        if (heading) root.appendChild(heading);
        root.appendChild(grid);
        root.appendChild(el('p', 'rv-attrib', 'Reviews and photos from customers on Google and Facebook, shown as they were written.'));
        root.classList.add('is-live');
    }

    // ── /reviews/ page ────────────────────────────────────
    function renderAll(root, d) {
        var mount = root.querySelector('[data-reviews-mount]') || root;
        var photoCount = d.reviews.filter(function (r) { return (r.images || []).length; }).length;
        var filters = [
            { key: 'all', label: 'All', n: d.reviews.length },
            { key: 'google', label: 'Google', n: d.reviews.filter(function (r) { return r.source === 'google'; }).length },
            { key: 'facebook', label: 'Facebook', n: d.reviews.filter(function (r) { return r.source === 'facebook'; }).length },
            { key: 'photos', label: 'With photos', n: photoCount }
        ];
        Object.keys(d.services).forEach(function (k) {
            var n = d.reviews.filter(function (r) { return (r.services || []).indexOf(k) > -1; }).length;
            if (n) filters.push({ key: k, label: d.services[k], n: n, service: true });
        });

        var bar = el('div', 'rv-filters');
        bar.setAttribute('role', 'group');
        bar.setAttribute('aria-label', 'Show reviews from');
        var list = el('div', 'rv-wall');
        var status = el('p', 'rv-status sr-only');
        status.setAttribute('aria-live', 'polite');

        function apply(key) {
            bar.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.key === key)); });
            var shown = d.reviews.filter(function (r) {
                if (key === 'all') return true;
                if (key === 'photos') return (r.images || []).length;
                if (d.services[key]) return (r.services || []).indexOf(key) > -1;
                return r.source === key;
            });
            list.textContent = '';
            shown.forEach(function (r) { list.appendChild(card(r, true)); });
            status.textContent = 'Showing ' + shown.length + ' reviews';
        }
        filters.forEach(function (f) {
            var b = el('button', 'rv-chip');
            b.type = 'button';
            b.dataset.key = f.key;
            b.appendChild(document.createTextNode(f.label + ' '));
            b.appendChild(el('span', 'rv-chip-n', String(f.n)));
            if (f.service) b.classList.add('rv-chip--svc');
            b.onclick = function () { apply(f.key); history.replaceState(null, '', f.key === 'all' ? location.pathname : '#' + f.key); };
            bar.appendChild(b);
        });

        var layout = el('div', 'rv-grid rv-grid--all');
        layout.appendChild(scores(d, false));
        var col = el('div', 'rv-col');
        col.appendChild(bar);
        col.appendChild(status);
        col.appendChild(list);
        layout.appendChild(col);
        mount.textContent = '';
        mount.appendChild(layout);
        root.classList.add('is-live');
        // /reviews/#detailing and the other filter links land on the wall (chrome.js reads data-land-for)
        root.setAttribute('data-land-for', filters.map(function (f) { return f.key; }).join(' '));
        var start = (location.hash || '').replace('#', '');
        apply(filters.some(function (f) { return f.key === start; }) ? start : 'all');
    }

    // ── service page block ────────────────────────────────
    function renderService(root, d, key) {
        var matched = d.reviews.filter(function (r) { return (r.services || []).indexOf(key) > -1; });
        if (!matched.length) return;
        var label = d.services[key];
        var limit = +root.getAttribute('data-reviews-limit') || 6;
        var shown = matched.filter(function (r) { return (r.images || []).length; })
            .concat(matched.filter(function (r) { return !(r.images || []).length; }))
            .slice(0, limit);

        var heading = root.querySelector('h2');
        var panel = scores(d, false);
        var svc = el('div', 'rv-score rv-svc');
        svc.appendChild(el('p', 'rv-src-h', label));
        svc.appendChild(el('p', 'rv-svc-n display', String(matched.length)));
        svc.appendChild(el('p', 'rv-count', matched.length === 1 ? 'review mentions this work' : 'reviews mention this work'));
        panel.insertBefore(svc, panel.firstChild);
        var cta = panel.querySelector('.rv-cta');
        var more = matched.length > shown.length;
        cta.insertBefore(link(more ? '/reviews/#' + key : '/reviews/', 'btn btn-primary', more ? 'Read all ' + matched.length + ' ' + label.toLowerCase() + ' reviews' : 'Read all ' + d.total + ' reviews'), cta.firstChild);

        var list = el('div', 'rv-list');
        shown.forEach(function (r) { list.appendChild(card(r, false)); });
        var grid = el('div', 'rv-grid');
        grid.appendChild(panel);
        grid.appendChild(shelf(list));
        if (list.children.length > 1) grid.appendChild(el('p', 'rv-hint', 'Swipe for more reviews'));
        root.textContent = '';
        if (heading) root.appendChild(heading);
        root.appendChild(grid);
        root.appendChild(el('p', 'rv-attrib', 'Reviews from customers on Google and Facebook that mention ' + label.toLowerCase() + ', shown as they were written.'));
        root.classList.add('is-live');
    }

    function get(url) {
        return fetch(url, { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
    }

    Promise.all([get('/assets/data/reviews-all.json'), get('/assets/data/reviews.json')]).then(function (res) {
        var all = res[0];
        if (!all || !Array.isArray(all.reviews) || !all.reviews.length || !all.google || !all.facebook) return;
        var d = merge(all, res[1]);
        roots.forEach(function (root) {
            var mode = root.getAttribute('data-reviews');
            if (mode === 'all') renderAll(root, d);
            else if (mode && d.services[mode]) renderService(root, d, mode);
            else renderHome(root, d);
        });
    });
})();

// /gallery/: before and after sliders, service filter, shop photos that change with the scroll. Without JavaScript the page still shows
// the first shop photo and every pair split down the middle.
(function () {
    'use strict';

    function initSlider(box) {
        var range = box.querySelector('input');
        function set(p) {
            p = Math.max(0, Math.min(100, p));
            box.style.setProperty('--p', p);
            range.value = Math.round(p);
            range.setAttribute('aria-valuetext', Math.round(p) + '% before, ' + (100 - Math.round(p)) + '% after');
        }
        function at(e) {
            var r = box.getBoundingClientRect();
            set((e.clientX - r.left) / r.width * 100);
        }
        var on = false;
        box.addEventListener('pointerdown', function (e) {
            if (e.button) return;
            on = true;
            box.setPointerCapture(e.pointerId);
            // a finger may be starting a page scroll, so touch waits for a sideways move; a mouse jumps right away
            if (e.pointerType === 'mouse') at(e);
        });
        box.addEventListener('pointermove', function (e) { if (on) at(e); });
        box.addEventListener('pointerup', function (e) { if (on) at(e); on = false; });
        box.addEventListener('pointercancel', function () { on = false; });
        range.addEventListener('input', function () { set(+range.value); });
        set(50);
    }

    function initFilters(bar) {
        var pairs = document.querySelectorAll('.gal-pair');
        bar.hidden = false;
        bar.addEventListener('click', function (e) {
            var b = e.target.closest('button');
            if (!b) return;
            bar.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
            pairs.forEach(function (p) { p.hidden = b.dataset.f !== 'all' && p.dataset.svc !== b.dataset.f; });
        });
    }

    // Shop front photos: the block stays on screen while the page scrolls past it, and the scroll position picks the photo.
    // A slow scroll fades gently from one to the next, a fast one runs through them, and scrolling up goes back.
    // Native scrolling only. Reduced motion and very short screens get the arrows without the pinned scroll.
    function initShow(show) {
        var EASE = 90; // ms the photo takes to catch up with the scroll
        var box = show.querySelector('.gal-slides');
        var slides = [].slice.call(show.querySelectorAll('.gal-slide'));
        var count = show.querySelector('.gal-count');
        var prev = show.querySelector('.gal-prev'), next = show.querySelector('.gal-next');
        var last = slides.length - 1;
        var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
        var room = window.matchMedia('(min-height: 600px)');
        var pinned = false, want = 0, pos = 0, named = -1, raf = 0, then = 0, down = null;

        // heading, photos and the gallery and social links travel together inside a tall track
        var track = document.createElement('div'), pin = document.createElement('div'), run = document.createElement('div');
        var head = show.previousElementSibling, more = show.nextElementSibling;
        track.className = 'gal-track';
        pin.className = 'gal-pin';
        run.className = 'gal-run';
        run.style.setProperty('--steps', last);
        show.parentNode.insertBefore(track, head && /^H[1-6]$/.test(head.tagName) ? head : show);
        if (head && /^H[1-6]$/.test(head.tagName)) pin.appendChild(head);
        pin.appendChild(show);
        if (more && more.classList.contains('gal-more--social')) pin.appendChild(more);
        // pinned parts can rest in the strip at the bottom of the screen that reveal.js ignores, so they never wait for it
        [].forEach.call(pin.children, function (el) { el.removeAttribute('data-reveal'); });
        track.appendChild(pin);
        track.appendChild(run);

        function loadAll() {
            slides.forEach(function (s) {
                var img = s.querySelector('img');
                if (!img.dataset.src) return;
                img.addEventListener('load', wake, { once: true });
                img.src = img.dataset.src;
                img.removeAttribute('data-src');
            });
        }
        function ready(n) { var img = slides[n].querySelector('img'); return !img.dataset.src && img.complete; }

        // the lower photo stays solid and the next one fades in over it, so the background never shows through
        function paint() {
            var low = Math.floor(pos), mix = pos - low, n = Math.round(pos);
            slides.forEach(function (s, k) {
                var o = k === low ? 1 : k === low + 1 ? mix : 0;
                s.style.opacity = o;
                s.style.visibility = o ? 'visible' : 'hidden';
            });
            if (n === named) return;
            named = n;
            slides.forEach(function (s, k) { s.classList.toggle('is-on', k === n); s.setAttribute('aria-hidden', String(k !== n)); });
            count.textContent = (n + 1) + ' of ' + slides.length;
            prev.disabled = n === 0;
            next.disabled = n === last;
        }
        function frame(t) {
            raf = 0;
            var dt = then ? Math.min(64, t - then) : 16, to = want;
            then = t;
            // wait on the photo in view until the one after it has loaded
            if (to > pos && !ready(Math.min(last, Math.floor(pos) + 1))) to = Math.floor(pos);
            if (to < pos && !ready(Math.floor(pos))) to = Math.ceil(pos);
            pos = reduce.matches ? to : pos + (to - pos) * (1 - Math.exp(-dt / EASE));
            if (Math.abs(to - pos) < 0.004) pos = to;
            paint();
            if (pos !== to) raf = requestAnimationFrame(frame);
            else then = 0;
        }
        function wake() { if (!raf) raf = requestAnimationFrame(frame); }

        function start() { return track.getBoundingClientRect().top + window.scrollY - (parseFloat(getComputedStyle(pin).top) || 0); }
        function read() {
            if (!pinned) return;
            var p = (window.scrollY - start()) / (run.offsetHeight || 1);
            var n = Math.round(Math.max(0, Math.min(1, p)) * last);
            if (n !== want) { want = n; wake(); }
        }
        function go(n) {
            n = Math.max(0, Math.min(last, n));
            loadAll();
            if (pinned) window.scrollTo({ top: Math.round(start() + run.offsetHeight * n / last), behavior: 'smooth' });
            else { want = n; wake(); }
        }
        function fit() {
            pinned = !reduce.matches && room.matches;
            track.classList.toggle('is-pinned', pinned);
            if (pinned) {
                // sits in the middle of the space under the header
                var h = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 0;
                pin.style.top = Math.round(h + Math.max(12, (document.documentElement.clientHeight - h - pin.offsetHeight) / 2)) + 'px';
            }
            read();
        }

        // sideways swipe on a phone; up and down stays a normal scroll (touch-action: pan-y)
        box.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse' && e.isPrimary) down = { x: e.clientX, n: want }; });
        box.addEventListener('pointerup', function (e) {
            if (down && Math.abs(e.clientX - down.x) > 32) go(down.n + (e.clientX < down.x ? 1 : -1));
            down = null;
        });
        box.addEventListener('pointercancel', function () { down = null; });
        prev.addEventListener('click', function () { go(want - 1); });
        next.addEventListener('click', function () { go(want + 1); });

        show.querySelector('.gal-ctrl').hidden = false;
        window.addEventListener('scroll', read, { passive: true });
        window.addEventListener('resize', fit);
        window.addEventListener('load', fit);
        [reduce, room].forEach(function (m) { if (m.addEventListener) m.addEventListener('change', fit); });
        if ('IntersectionObserver' in window) {
            var io = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { loadAll(); io.disconnect(); } }, { rootMargin: '100% 0px' });
            io.observe(track);
        } else loadAll();
        fit();
        paint();
    }

    document.querySelectorAll('.ba').forEach(initSlider);
    document.querySelectorAll('.gal-filters').forEach(initFilters);
    document.querySelectorAll('.gal-show').forEach(initShow);
})();

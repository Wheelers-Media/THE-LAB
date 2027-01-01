// /gallery/: before and after sliders, service filter, full-width shop front that plays with the scroll. Without JavaScript the page still shows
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

    // Shop front, full width: one parking spot from sunrise to night. The stage pins under the header while the page scrolls
    // past it, and the scroll position drives everything: the title lifts off, each vehicle is wiped in behind a slanted edge
    // while the building stays put, and the last photo dims for the social links. Scrolling up plays it backwards.
    // Native scrolling only. Reduced motion and very short screens get a plain photo with arrows.
    function initStage(sec) {
        var A = 0.5, B = 0.5, C = sec.querySelector('.sf-end') ? 0.9 : 0.15; // screens of scroll: title, each vehicle, ending
        var EASE = 80; // ms the picture takes to catch up with the scroll
        var $ = function (q) { return sec.querySelector(q); };
        var stage = $('.sf-stage'), view = $('.sf-view'), cam = $('.sf-cam'), edge = $('.sf-edge'), title = $('.sf-title');
        var info = $('.sf-info'), end = $('.sf-end'), prev = $('.sf-prev'), next = $('.sf-next');
        var slides = [].slice.call(sec.querySelectorAll('.sf-slide')), names = [].slice.call(sec.querySelectorAll('.sf-name'));
        var last = slides.length - 1, total = A + B * last + C;
        var reduce = window.matchMedia('(prefers-reduced-motion: reduce)'), room = window.matchMedia('(min-height: 520px)');
        var pinned = false, want = 0, now = 0, raf = 0, then = 0, flat = 0, spare = 0, vh = 1, top = 0, down = null, lit = -1;

        function clamp(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
        function loadAll() {
            slides.forEach(function (s) {
                var img = s.querySelector('img');
                if (!img.dataset.src) return;
                img.addEventListener('load', wake, { once: true });
                img.srcset = img.dataset.srcset;
                img.src = img.dataset.src;
                img.removeAttribute('data-src');
            });
        }
        function ready(n) { var img = slides[n].querySelector('img'); return !img.dataset.src && img.complete; }

        // pos 2.4 = vehicle 2 is parked and vehicle 3 is part of the way in
        function photos(pos) {
            var low = Math.min(last, Math.floor(pos)), f = pos - low, w = clamp((f - 0.15) / 0.7);
            if (w && !ready(low + 1)) w = 0; // never wipe to an empty photo
            if (w === 1) { low++; w = 0; }
            var x = 116 * (1 - w);
            slides.forEach(function (s, k) {
                var on = k === low || (w > 0 && k === low + 1);
                s.style.visibility = on ? 'visible' : 'hidden';
                s.style.clipPath = on && k !== low ? 'polygon(' + x + '% 0,100% 0,100% 100%,' + (x - 16) + '% 100%)' : 'none';
            });
            edge.style.visibility = w ? 'visible' : 'hidden';
            if (w) edge.style.clipPath = 'polygon(' + (x - 0.12) + '% 0,' + (x + 0.12) + '% 0,' + (x - 15.88) + '% 100%,' + (x - 16.12) + '% 100%)';
            // tall screens see part of the photo: the camera rests on the front of the vehicle and swings along it as the next one arrives
            var swing = Math.sin(Math.PI * w);
            cam.style.transform = 'translate3d(' + (-spare * (0.8 - 0.55 * swing)) + 'px,0,0) scale(' + (1 + 0.035 * swing) + ')';
            names.forEach(function (n, k) {
                var d = k - low - w;
                n.style.visibility = Math.abs(d) < 1 ? 'visible' : 'hidden';
                n.style.transform = 'translate3d(0,' + d * 100 + '%,0)';
            });
            var n = low + (w > 0.5 ? 1 : 0);
            if (n === lit) return;
            lit = n;
            slides.forEach(function (s, k) { s.setAttribute('aria-hidden', String(k !== n)); });
            prev.disabled = n === 0;
            next.disabled = n === last;
        }
        function paint() {
            if (!pinned) { photos(flat); return; }
            var a = clamp(now / A), c = clamp((now - A - B * last) / C * 1.5 - 0.2);
            photos(Math.max(0, Math.min(last, (now - A) / B)));
            title.style.opacity = 1 - clamp(a * 1.25);
            title.style.transform = 'translate3d(0,' + a * -38 + '%,0)';
            var show = end ? clamp((a - 0.45) * 2) * (1 - clamp(c * 2.5)) : clamp((a - 0.45) * 2);
            info.style.opacity = show;
            info.style.visibility = show ? 'visible' : 'hidden';
            if (!end) return;
            end.style.opacity = c;
            end.style.pointerEvents = c > 0.5 ? 'auto' : 'none';
            [].forEach.call(end.children, function (el, k) { el.style.transform = 'translate3d(0,' + (1 - clamp(c * 1.5 - k * 0.15)) * 48 + 'px,0)'; });
        }
        function frame(t) {
            raf = 0;
            var dt = then ? Math.min(64, t - then) : 16;
            then = t;
            now += (want - now) * (1 - Math.exp(-dt / EASE));
            if (Math.abs(want - now) < 0.0015) now = want;
            paint();
            if (now !== want) raf = requestAnimationFrame(frame); else then = 0;
        }
        function wake() { if (!raf) raf = requestAnimationFrame(frame); }
        function read() {
            if (!pinned) return;
            var y = top - sec.getBoundingClientRect().top; // how far the page has scrolled since the stage pinned
            // the photo opens from a framed card to the full width as it arrives
            var k = clamp(1 + y / (vh * 0.7));
            view.style.clipPath = k < 1 ? 'inset(0 ' + (1 - k) * 7 + '% round ' + (1 - k) * 28 + 'px)' : 'none';
            want = Math.max(0, Math.min(total, y / vh));
            if (want !== now) wake();
        }
        function at() { return pinned ? Math.max(0, Math.min(last, Math.round((want - A) / B))) : flat; }
        function jump(t) { window.scrollTo({ top: Math.round(sec.getBoundingClientRect().top + window.scrollY - top + t * vh), behavior: reduce.matches ? 'auto' : 'smooth' }); }
        function go(n) {
            n = Math.max(0, Math.min(last, n));
            loadAll();
            if (pinned) { jump(A + B * n + (n === 0 ? 0.02 : 0)); return; }
            flat = n;
            if (ready(n)) paint(); else slides[n].querySelector('img').addEventListener('load', paint, { once: true });
        }
        function fit() {
            pinned = !reduce.matches && room.matches;
            sec.classList.toggle('is-pinned', pinned);
            if (!pinned) [title, info, end, view].forEach(function (el) { if (el) el.removeAttribute('style'); });
            vh = stage.offsetHeight || 1;
            sec.style.height = pinned ? Math.round(vh * (1 + total)) + 'px' : '';
            top = pinned ? parseFloat(getComputedStyle(stage).top) || 0 : 0;
            spare = Math.max(0, cam.offsetWidth - view.clientWidth);
            read();
            now = want;
            paint();
        }

        // sideways swipe on a phone; up and down stays a normal scroll (touch-action: pan-y)
        stage.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse' && e.isPrimary) down = { x: e.clientX, n: at() }; });
        stage.addEventListener('pointerup', function (e) {
            if (down && Math.abs(e.clientX - down.x) > 32) go(down.n + (e.clientX < down.x ? 1 : -1));
            down = null;
        });
        stage.addEventListener('pointercancel', function () { down = null; });
        prev.addEventListener('click', function () { go(at() - 1); });
        next.addEventListener('click', function () { go(at() + 1); });
        // someone tabbing to the links gets taken to them
        if (end) end.addEventListener('focusin', function () { if (pinned && want < total - C * 0.3) jump(total); });

        $('.sf-ctrl').hidden = false;
        window.addEventListener('scroll', read, { passive: true });
        window.addEventListener('load', fit);
        // phones resize the window when the address bar hides; only a real change of size counts
        var size = '';
        window.addEventListener('resize', function () { var s = window.innerWidth + 'x' + stage.offsetHeight; if (s !== size) { size = s; fit(); } });
        [reduce, room].forEach(function (m) { if (m.addEventListener) m.addEventListener('change', fit); });
        if ('IntersectionObserver' in window) {
            var io = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { loadAll(); io.disconnect(); } }, { rootMargin: '100% 0px' });
            io.observe(sec);
        } else loadAll();
        fit();
    }

    document.querySelectorAll('.ba').forEach(initSlider);
    document.querySelectorAll('.gal-filters').forEach(initFilters);
    document.querySelectorAll('.sf').forEach(initStage);
})();

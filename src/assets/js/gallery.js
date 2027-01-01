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

    // four photos from shop-reel.js, different on every visit
    function pickFour(all) {
        var cars = {}, sets = {}, out = [];
        all = all.slice();
        for (var i = all.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = all[i]; all[i] = all[j]; all[j] = t; }
        function take(ok) {
            for (var k = 0; k < all.length; k++) {
                var p = all[k];
                if (cars[p.car] || sets[p.set] || !ok(p)) continue;
                cars[p.car] = sets[p.set] = 1;
                out.push(p);
                return;
            }
        }
        function work(p) { return p.set !== 'day' && p.set !== 'night'; }
        take(function (p) { return p.set === 'day'; });
        take(function (p) { return p.set === 'night'; });
        take(work);
        take(work);
        return out;
    }
    function addReel(sec) {
        var four = pickFour(window.LAB_REEL || []);
        if (four.length < 2) return; // the photo in the page stays
        var cam = sec.querySelector('.sf-cam'), edge = sec.querySelector('.sf-edge'), names = sec.querySelector('.sf-names');
        sec.querySelectorAll('.sf-slide, .sf-name').forEach(function (el) { el.remove(); });
        four.forEach(function (it) {
            var slide = document.createElement('div'), img = document.createElement('img');
            slide.className = 'sf-slide';
            if (it.x !== undefined) { slide.dataset.x = it.x; slide.dataset.y = it.y; }
            img.alt = it.alt;
            img.width = 1600;
            img.height = 900;
            img.sizes = '(max-aspect-ratio: 1/1) 110vw, 100vw';
            img.dataset.srcset = it.src + '.jpg 1600w, ' + it.src + '-2200.jpg 2200w';
            img.dataset.src = it.src + '.jpg';
            slide.appendChild(img);
            cam.insertBefore(slide, edge);
            var p = document.createElement('p'), b = document.createElement('b'), t = document.createElement('span');
            p.className = 'sf-name';
            b.className = 'display';
            b.textContent = it.line;
            t.textContent = it.job;
            p.appendChild(b);
            p.appendChild(t);
            names.appendChild(p);
        });
    }

    // Shop front, full width: one parking spot by day and by night, then two jobs. The stage pins under the header while the page scrolls
    // past it, and the scroll position drives everything: the title lifts off, each vehicle is wiped in behind a slanted edge
    // while the building stays put, the last photo dims for the social links and the closing call,
    // and the picture fades to black so the footer carries straight on. Scrolling up plays it backwards.
    // Native scrolling only. Reduced motion and very short screens get a plain photo with arrows.
    function initStage(sec) {
        addReel(sec);
        var A = 0.4, B = 0.5, C = sec.querySelector('.sf-end') ? 1.25 : 0.15; // screens of scroll: title, each photo, ending
        var EASE = 80; // ms the picture takes to catch up with the scroll
        var $ = function (q) { return sec.querySelector(q); };
        var stage = $('.sf-stage'), view = $('.sf-view'), cam = $('.sf-cam'), edge = $('.sf-edge'), title = $('.sf-title');
        var info = $('.sf-info'), end = $('.sf-end'), close = $('.sf-close'), black = $('.sf-black'), foot = close && document.querySelector('.site-footer > div'), prev = $('.sf-prev'), next = $('.sf-next');
        var slides = [].slice.call(sec.querySelectorAll('.sf-slide')), names = [].slice.call(sec.querySelectorAll('.sf-name'));
        var last = slides.length - 1, total = A + B * last + C;
        var reduce = window.matchMedia('(prefers-reduced-motion: reduce)'), room = window.matchMedia('(min-height: 520px)');
        var pinned = false, want = 0, now = 0, raf = 0, then = 0, flat = 0, spareX = 0, spareY = 0, loaded = -1, vh = 1, top = 0, down = null, lit = -1;

        function clamp(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
        // photos load a few ahead of the one on screen, not all at once
        function load(upTo) {
            upTo = Math.min(last, upTo);
            if (upTo <= loaded) return;
            loaded = upTo;
            slides.slice(0, upTo + 1).forEach(function (s) {
                var img = s.querySelector('img');
                if (!img.dataset.src) return;
                img.addEventListener('load', wake, { once: true });
                img.srcset = img.dataset.srcset;
                img.src = img.dataset.src;
                img.removeAttribute('data-src');
            });
        }
        function ready(n) { var img = slides[n].querySelector('img'); return !img.dataset.src && img.complete; }

        // the part of a photo to keep in view, 0 to 1; the shop front keeps the grille and the sign, or the wheels once the screen is too wide for both
        function rest(k, axis) {
            var v = slides[k].dataset[axis];
            return v !== undefined ? +v : axis === 'x' ? 0.8 : spareY > cam.offsetHeight * 0.2 ? 0.62 : 0.2;
        }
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
            // very wide screens do the same up and down: wheels while parked, the sign in passing
            var swing = Math.sin(Math.PI * w), to = w ? low + 1 : low, drift = slides[to].dataset.x ? 0 : swing;
            var fx = rest(low, 'x') + (rest(to, 'x') - rest(low, 'x')) * w, fy = rest(low, 'y') + (rest(to, 'y') - rest(low, 'y')) * w;
            cam.style.transform = 'translate3d(' + -spareX * (fx - 0.55 * drift) + 'px,' + -spareY * fy * (1 - drift) + 'px,0) scale(' + (1 + 0.035 * swing) + ')';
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
            var a = clamp(now / A), e = now - A - B * last, c = clamp((e - 0.1) / 0.2);
            photos(Math.max(0, Math.min(last, (now - A) / B)));
            title.style.opacity = 1 - clamp(a * 1.25);
            title.style.transform = 'translate3d(0,' + a * -38 + '%,0)';
            var show = end ? clamp((a - 0.45) * 2) * (1 - clamp(c * 2.5)) : clamp((a - 0.45) * 2);
            info.style.opacity = show;
            info.style.visibility = show ? 'visible' : 'hidden';
            if (!end) return;
            var out = clamp((e - 0.55) / 0.15), d = clamp((e - 0.68) / 0.22);
            black.style.opacity = c * 0.8 + clamp((e - 0.85) / 0.3) * 0.2;
            panel(end, c * (1 - out), c, out);
            panel(close, d, d, 0);
        }
        // text rises in line by line, and leaves upwards
        function panel(el, o, into, out) {
            el.style.opacity = o;
            el.style.pointerEvents = o > 0.5 ? 'auto' : 'none';
            [].forEach.call(el.children, function (x, k) { x.style.transform = 'translate3d(0,' + ((1 - clamp(into * 1.5 - k * 0.12)) * 48 - out * 64) + 'px,0)'; });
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
            if (k > 0) load(Math.ceil((want - A) / B) + 3);
            // the footer comes up out of the same black
            if (foot) {
                var r = foot.parentNode.getBoundingClientRect(), v = clamp((window.innerHeight - r.top) / Math.min(r.height, window.innerHeight) * 1.5);
                foot.style.opacity = v;
                foot.style.transform = v < 1 ? 'translate3d(0,' + (1 - v) * 56 + 'px,0)' : 'none';
            }
            if (want !== now) wake();
        }
        function at() { return pinned ? Math.max(0, Math.min(last, Math.round((want - A) / B))) : flat; }
        function jump(t) { window.scrollTo({ top: Math.round(sec.getBoundingClientRect().top + window.scrollY - top + t * vh), behavior: reduce.matches ? 'auto' : 'smooth' }); }
        function go(n) {
            n = Math.max(0, Math.min(last, n));
            load(n + 1);
            if (pinned) { jump(A + B * n + (n === 0 ? 0.02 : 0)); return; }
            flat = n;
            if (ready(n)) paint(); else slides[n].querySelector('img').addEventListener('load', paint, { once: true });
        }
        function fit() {
            pinned = !reduce.matches && room.matches;
            sec.classList.toggle('is-pinned', pinned);
            if (!pinned) [title, info, end, close, black, view, foot].forEach(function (el) { if (el) el.removeAttribute('style'); });
            vh = stage.offsetHeight || 1;
            sec.style.height = pinned ? Math.round(vh * (1 + total)) + 'px' : '';
            top = pinned ? parseFloat(getComputedStyle(stage).top) || 0 : 0;
            spareX = Math.max(0, cam.offsetWidth - view.clientWidth);
            spareY = Math.max(0, cam.offsetHeight - view.clientHeight);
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
        if (end) end.addEventListener('focusin', function () { if (pinned) jump(A + B * last + 0.42); });
        if (close) close.addEventListener('focusin', function () { if (pinned && want < total - 0.35) jump(total - 0.25); });

        $('.sf-ctrl').hidden = false;
        window.addEventListener('scroll', read, { passive: true });
        window.addEventListener('load', fit);
        // phones resize the window when the address bar hides; only a real change of size counts
        var size = '';
        window.addEventListener('resize', function () { var s = window.innerWidth + 'x' + stage.offsetHeight; if (s !== size) { size = s; fit(); } });
        [reduce, room].forEach(function (m) { if (m.addEventListener) m.addEventListener('change', fit); });
        if ('IntersectionObserver' in window) {
            var io = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { load(2); io.disconnect(); } }, { rootMargin: '100% 0px' });
            io.observe(sec);
        } else load(last);
        fit();
    }

    document.querySelectorAll('.ba').forEach(initSlider);
    document.querySelectorAll('.gal-filters').forEach(initFilters);
    document.querySelectorAll('.sf').forEach(initStage);
})();

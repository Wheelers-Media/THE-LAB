// /gallery/: before and after sliders, service filter, fading slideshow. Without JavaScript the page still shows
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

    function initShow(show) {
        var HOLD = 1500, FADE = 400, SETTLE = 260;
        var box = show.querySelector('.gal-slides');
        var slides = [].slice.call(show.querySelectorAll('.gal-slide'));
        var count = show.querySelector('.gal-count');
        var play = show.querySelector('.gal-play');
        var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        // i is the photo asked for, shown is the one on screen; they differ while the next photo is still loading
        var i = 0, shown = 0, seq = 0, timer = null, inView = false, held = false, drag = null, settling = false;
        var playing = !still;

        function wrap(n) { return (n + slides.length) % slides.length; }
        function load(n) {
            var img = slides[n].querySelector('img');
            if (img.dataset.src) { img.src = img.dataset.src; img.removeAttribute('data-src'); }
            return img;
        }
        function mark(n) {
            i = shown = n;
            slides.forEach(function (s, k) { s.classList.toggle('is-on', k === n); s.setAttribute('aria-hidden', String(k !== n)); });
            count.textContent = (n + 1) + ' of ' + slides.length;
            load(wrap(n + 1));
        }
        function go(n) {
            if (drag || settling) return;
            n = wrap(n);
            i = n;
            var me = ++seq, img = load(n);
            clearTimeout(timer);
            // fade only once the next photo is decoded, so it never fades to an empty box
            (img.decode ? img.decode() : Promise.resolve()).catch(function () {}).then(function () {
                if (me !== seq) return;
                mark(n);
                tick();
            });
        }
        // each photo holds for HOLD once its fade has finished
        function tick() {
            clearTimeout(timer);
            if (playing && inView && !held && !drag && !settling && !document.hidden) timer = setTimeout(function () { go(shown + 1); }, HOLD + (still ? 0 : FADE));
        }
        function label() { play.textContent = playing ? 'Pause' : 'Play'; }

        // finger swipe. Up and down still scrolls the page (touch-action: pan-y)
        function place(dx) {
            var w = box.clientWidth, side = dx < 0 ? 1 : -1, n = wrap(shown + side);
            if (drag.n !== n) {
                if (drag.n !== undefined) { slides[drag.n].classList.remove('is-drag'); slides[drag.n].style.transform = ''; }
                drag.n = n;
                load(n);
                slides[n].classList.add('is-drag');
            }
            drag.side = side;
            drag.dx = dx;
            slides[shown].style.transform = 'translateX(' + dx + 'px)';
            slides[n].style.transform = 'translateX(' + (dx + side * w) + 'px)';
        }
        function release(cancelled) {
            var d = drag;
            drag = null;
            if (!d) return;
            if (!d.on) { tick(); return; }
            var w = box.clientWidth, a = slides[shown], b = slides[d.n];
            var flick = Math.abs(d.v) > 0.3 && (d.v < 0 ? 1 : -1) === d.side;
            var turn = !cancelled && (Math.abs(d.dx) > w * 0.25 || flick);
            settling = true;
            box.classList.add('is-settle');
            a.style.transform = 'translateX(' + (turn ? -d.side * w : 0) + 'px)';
            b.style.transform = 'translateX(' + (turn ? 0 : d.side * w) + 'px)';
            setTimeout(function () {
                box.classList.remove('is-settle');
                if (turn) mark(d.n);
                [a, b].forEach(function (s) { s.classList.remove('is-drag'); s.style.transform = ''; });
                void box.offsetWidth;
                box.classList.remove('is-swipe');
                settling = false;
                tick();
            }, still ? 0 : SETTLE + 20);
        }
        box.addEventListener('pointerdown', function (e) {
            if (e.pointerType === 'mouse' || !e.isPrimary || drag || settling) return;
            seq++;
            i = shown;
            drag = { id: e.pointerId, x: e.clientX, on: false, v: 0, lx: e.clientX, lt: e.timeStamp };
            clearTimeout(timer);
            load(wrap(shown - 1));
        });
        box.addEventListener('pointermove', function (e) {
            if (!drag || e.pointerId !== drag.id) return;
            if (!drag.on) {
                if (Math.abs(e.clientX - drag.x) < 8) return;
                drag.on = true;
                drag.x = e.clientX;
                box.setPointerCapture(e.pointerId);
                box.classList.add('is-swipe');
                slides[shown].classList.add('is-drag');
            }
            if (e.timeStamp > drag.lt) { drag.v = (e.clientX - drag.lx) / (e.timeStamp - drag.lt); drag.lx = e.clientX; drag.lt = e.timeStamp; }
            place(e.clientX - drag.x);
        });
        box.addEventListener('pointerup', function (e) {
            if (!drag || e.pointerId !== drag.id) return;
            if (e.timeStamp - drag.lt > 80) drag.v = 0;
            release(false);
        });
        box.addEventListener('pointercancel', function (e) { if (drag && e.pointerId === drag.id) release(true); });

        show.querySelector('.gal-ctrl').hidden = false;
        show.querySelector('.gal-prev').addEventListener('click', function () { go(i - 1); });
        show.querySelector('.gal-next').addEventListener('click', function () { go(i + 1); });
        play.addEventListener('click', function () { playing = !playing; label(); tick(); });
        show.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { held = true; tick(); } });
        show.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') { held = false; tick(); } });
        document.addEventListener('visibilitychange', tick);
        if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { inView = e[0].isIntersecting; tick(); }, { threshold: 0.3 }).observe(show);
        else inView = true;
        label();
        go(0);
    }

    document.querySelectorAll('.ba').forEach(initSlider);
    document.querySelectorAll('.gal-filters').forEach(initFilters);
    document.querySelectorAll('.gal-show').forEach(initShow);
})();

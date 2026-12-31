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
        var slides = [].slice.call(show.querySelectorAll('.gal-slide'));
        var count = show.querySelector('.gal-count');
        var play = show.querySelector('.gal-play');
        var i = 0, timer = null, inView = false, held = false;
        var playing = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        function load(n) {
            var img = slides[n].querySelector('img');
            if (img.dataset.src) { img.src = img.dataset.src; img.removeAttribute('data-src'); }
            return img;
        }
        function go(n) {
            n = (n + slides.length) % slides.length;
            var img = load(n);
            i = n;
            // fade only once the next photo is decoded, so it never fades to an empty box
            (img.decode ? img.decode() : Promise.resolve()).catch(function () {}).then(function () {
                if (n !== i) return;
                slides.forEach(function (s, k) { s.classList.toggle('is-on', k === n); s.setAttribute('aria-hidden', String(k !== n)); });
                count.textContent = (n + 1) + ' of ' + slides.length;
                load((n + 1) % slides.length);
            });
        }
        function tick() {
            clearInterval(timer);
            timer = playing && inView && !held && !document.hidden ? setInterval(function () { go(i + 1); }, 5000) : null;
        }
        function label() { play.textContent = playing ? 'Pause' : 'Play'; }

        show.querySelector('.gal-ctrl').hidden = false;
        show.querySelector('.gal-prev').addEventListener('click', function () { go(i - 1); tick(); });
        show.querySelector('.gal-next').addEventListener('click', function () { go(i + 1); tick(); });
        play.addEventListener('click', function () { playing = !playing; label(); tick(); });
        show.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { held = true; tick(); } });
        show.addEventListener('pointerleave', function () { held = false; tick(); });
        document.addEventListener('visibilitychange', tick);
        if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { inView = e[0].isIntersecting; tick(); }, { threshold: 0.3 }).observe(show);
        else inView = true;
        label();
        go(0);
        tick();
    }

    document.querySelectorAll('.ba').forEach(initSlider);
    document.querySelectorAll('.gal-filters').forEach(initFilters);
    document.querySelectorAll('.gal-show').forEach(initShow);
})();

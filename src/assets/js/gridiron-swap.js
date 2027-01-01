// /gridiron/: the before and after stays on screen while the page scrolls past it. The scroll swipes the Gridiron bumper
// across truck one, brings in truck two and swipes again, and the four value points change with it. Scrolling up goes back.
// Native scrolling only. Reduced motion, no JavaScript, or a screen too short to fit it: two drag sliders and a plain list.
(function () {
    'use strict';
    var track = document.querySelector('.gx-swap-track');
    if (!track) return;
    var EASE = 90; // ms the picture takes to catch up with the scroll, same as the shop photos in gallery.js
    var pin = track.querySelector('.gx-swap-pin');
    var pairs = [].slice.call(track.querySelectorAll('.gal-pair'));
    var boxes = pairs.map(function (p) { return p.querySelector('.ba'); });
    var points = [].slice.call(track.querySelectorAll('.gx-swap-points li'));
    var bars = [].slice.call(track.querySelectorAll('.gx-swap-bar i'));
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    var pinned = false, pos = 0, want = 0, raf = 0, then = 0;

    // reveal.js would hold this block back until 12% of its height shows; it is taller than the screen, so it opts out
    track.removeAttribute('data-reveal');

    function part(a, b) { return Math.max(0, Math.min(1, (pos - a) / (b - a))); }
    function smooth(x) { return x * x * (3 - 2 * x); }

    // pos runs 0 to 4, one step for each value point
    function paint() {
        var turn = smooth(part(1.85, 2.15)), n = Math.min(3, Math.floor(pos));
        boxes[0].style.setProperty('--p', 100 * (1 - part(0.2, 1.6)));
        boxes[1].style.setProperty('--p', 100 * (1 - part(2.3, 3.7)));
        pairs[0].style.transform = 'translate3d(' + -100 * turn + '%,0,0)';
        pairs[1].style.transform = 'translate3d(' + 100 * (1 - turn) + '%,0,0)';
        points.forEach(function (li, k) { li.classList.toggle('is-on', k === n); li.classList.toggle('is-past', k < n); });
        bars.forEach(function (b, k) { b.style.setProperty('--f', part(k, k + 1)); });
    }
    function frame(t) {
        raf = 0;
        if (!pinned) return;
        var dt = then ? Math.min(64, t - then) : 16;
        then = t;
        pos += (want - pos) * (1 - Math.exp(-dt / EASE));
        if (Math.abs(want - pos) < 0.002) pos = want;
        paint();
        if (pos !== want) raf = requestAnimationFrame(frame);
        else then = 0;
    }
    function read() {
        if (!pinned) return;
        var run = track.offsetHeight - pin.offsetHeight;
        var gone = (parseFloat(getComputedStyle(pin).top) || 0) - track.getBoundingClientRect().top;
        want = 4 * Math.max(0, Math.min(1, gone / (run || 1)));
        if (want !== pos && !raf) raf = requestAnimationFrame(frame);
    }
    function layout() {
        pinned = !reduce.matches;
        track.classList.toggle('is-pinned', pinned);
        // too short for the whole block: leave the plain version
        if (pinned && pin.scrollHeight > pin.clientHeight + 1) { pinned = false; track.classList.remove('is-pinned'); }
        boxes.forEach(function (b) { b.querySelector('input').disabled = pinned; });
        if (pinned) { read(); paint(); return; }
        pairs.forEach(function (p) { p.style.transform = ''; });
        boxes.forEach(function (b) { b.style.setProperty('--p', b.querySelector('input').value); });
    }

    track.querySelectorAll('img').forEach(function (img) { img.loading = 'eager'; });
    layout();
    pos = want;
    if (pinned) paint();
    window.addEventListener('scroll', read, { passive: true });
    // phones fire resize when the address bar hides; only a new width or a real height change needs a new layout
    var w = window.innerWidth, h = window.innerHeight;
    window.addEventListener('resize', function () {
        if (window.innerWidth === w && Math.abs(window.innerHeight - h) < 120) { read(); return; }
        w = window.innerWidth; h = window.innerHeight;
        layout();
    });
    window.addEventListener('load', layout);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
    if (reduce.addEventListener) reduce.addEventListener('change', layout);
})();

// Fades a banner photo through other photos of our work.
// <img data-fade="/assets/hero/a.jpg@60%|/assets/hero/b.jpg@40%"> : the first @ is the horizontal focus when the photo is cropped,
// an optional second @ is a tall crop for phones (used where the shop sign would sit behind the headline).
// The photo in src always shows first, so the page loads as fast as before; the others follow in a random order.
// Several banners on one page take turns, so two photos never change together.
(function () {
    var HOLD = 5000, FADE = 600, phone = matchMedia('(max-width: 640px)').matches;
    var bases = [].slice.call(document.querySelectorAll('img[data-fade]'));
    var saver = navigator.connection && navigator.connection.saveData;
    if (!bases.length || saver || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    function shuffle(a) {
        for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
        return a;
    }
    var sets = bases.map(function (base) {
        var rest = shuffle(base.dataset.fade.split('|').map(function (s) {
            var p = s.split('@');
            return { src: phone && p[2] || p[0], x: phone && p[2] ? '50%' : p[1] || '50%' };
        }));
        var set = { base: base, list: rest.concat(null), n: 0, top: null, visible: false, next: null };
        return set;
    });

    // get the next photo ready; null is the first photo, which is always there underneath
    function ready(set) {
        var item = set.list[set.n];
        if (!item) return Promise.resolve(null);
        if (set.next) return set.next;
        var img = new Image();
        img.className = set.base.className + ' hero-layer';
        img.alt = '';
        img.setAttribute('aria-hidden', 'true');
        img.style.objectPosition = item.x + ' ' + getComputedStyle(set.base).objectPosition.split(' ')[1];
        img.src = item.src;
        return set.next = img.decode().then(function () { return img; });
    }
    function drop(img) { if (img) setTimeout(function () { img.remove(); }, FADE + 50); }
    function change(set) {
        return ready(set).then(function (img) {
            var old = set.top;
            if (img) {
                (old || set.base.closest('picture') || set.base).after(img);
                void img.offsetWidth;
                img.classList.add('is-on');
            } else if (old) old.classList.remove('is-on');
            drop(old);
            set.top = img;
        }).catch(function () {}).then(function () {
            set.next = null;
            set.n = (set.n + 1) % set.list.length;
        });
    }

    var turn = 0, timer = null, playing = true;
    function tick() {
        clearTimeout(timer);
        if (!playing || document.hidden || !sets.some(function (s) { return s.visible; })) return;
        timer = setTimeout(function () {
            var set = sets[turn];
            turn = (turn + 1) % sets.length;
            if (!set.visible) { tick(); return; }
            change(set).then(tick);
        }, (HOLD + FADE) / sets.length);
        if (sets[turn].visible) ready(sets[turn]).catch(function () {});
    }

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'hero-pause';
    function label() {
        btn.setAttribute('aria-label', playing ? 'Pause the photos' : 'Play the photos');
        btn.innerHTML = playing
            ? '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>'
            : '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5l11 7-11 7z"/></svg>';
    }
    btn.addEventListener('click', function () { playing = !playing; label(); tick(); });

    function start() {
        label();
        var last = bases[bases.length - 1];
        (last.closest('picture') || last).parentElement.appendChild(btn);
        document.addEventListener('visibilitychange', tick);
        var io = new IntersectionObserver(function (es) {
            es.forEach(function (e) { sets[bases.indexOf(e.target)].visible = e.isIntersecting; });
            tick();
        }, { threshold: 0.25 });
        bases.forEach(function (b) { io.observe(b); });
    }
    if (document.readyState === 'complete') start(); else addEventListener('load', start);
})();

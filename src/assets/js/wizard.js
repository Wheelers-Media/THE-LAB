// Step-by-step walkthrough engine used on the service pages.
// Markup: <section data-wz> with .wz-step children plus [data-wz-back] / [data-wz-next] buttons and optional
// [data-wz-bar] (progress), [data-wz-n], [data-wz-total], [data-wz-title]. Fires "wz:enter" on the section each time a step is shown.
(function () {
    const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Hands a walkthrough's choices to the booking form (intake.js reads sessionStorage.labForm).
    // set = { formFieldId: 'option label' | ['option label', ...] }. est = { total: 'from $379 CAD', lines: [{ label, price }] } is the price shown on the form.
    // veh = the vehicle that price is for (labVeh.get().label); the form drops the price if the vehicle changes. An empty summary clears this service's hand-off.
    window.labHandoff = function (service, summary, set, est, veh) {
        try {
            const old = JSON.parse(sessionStorage.getItem('labForm') || 'null');
            if (summary) sessionStorage.setItem('labForm', JSON.stringify({ service, summary, set, est: est || null, veh: veh || '', url: location.pathname + '#build' }));
            else if (old && old.service === service) sessionStorage.removeItem('labForm');
        } catch (e) { /* storage unavailable */ }
    };

    // Pick cards with a drawer (<details class="film-incl">): the chosen card opens its drawer and the rest stay closed,
    // so every option and the Next button fit on a phone screen. On wider screens every drawer starts open.
    // A drawer the visitor opens or closes by hand stays that way until that card is picked again.
    // Markup: .film > button.film-pick (the choice) + details.film-incl. onPick(card) runs for a tap anywhere on the card except the drawer's summary.
    const wide = matchMedia('(min-width:768px)');
    window.labPickCards = function (wrap, onPick) {
        wrap.querySelectorAll('.film').forEach((c) => {
            const d = c.querySelector('.film-incl');
            c.addEventListener('click', (e) => { if (!e.target.closest('summary')) onPick(c); });
            if (d) d.querySelector('summary').addEventListener('click', () => { d.dataset.user = d.open ? 'closed' : 'open'; });
        });
    };
    window.labSyncPicks = function (wrap, isOn) {
        wrap.querySelectorAll('.film').forEach((c) => {
            const on = isOn(c);
            const was = c.classList.contains('is-on');
            c.classList.toggle('is-on', on);
            const b = c.querySelector('.film-pick');
            if (b) b.setAttribute('aria-pressed', String(on));
            const d = c.querySelector('.film-incl');
            if (!d) return;
            if (on && !was) delete d.dataset.user;
            const want = d.dataset.user ? d.dataset.user === 'open' : (on || wide.matches);
            if (d.open !== want) d.open = want;
        });
    };

    document.querySelectorAll('[data-wz]').forEach((root) => {
        const steps = [...root.querySelectorAll('.wz-step')];
        const back = root.querySelector('[data-wz-back]');
        const next = root.querySelector('[data-wz-next]');
        const bar = root.querySelector('[data-wz-bar]');
        const n = root.querySelector('[data-wz-n]');
        const total = root.querySelector('[data-wz-total]');
        const title = root.querySelector('[data-wz-title]');
        let i = 0;

        function go(k, byUser) {
            const to = Math.max(0, Math.min(steps.length - 1, k));
            // the next step slides in from the side you are going (CSS wzIn reads --step-x)
            root.style.setProperty('--step-x', window.labStepX ? window.labStepX(byUser ? to - i : 0) : '0px');
            i = to;
            steps.forEach((s, j) => { s.hidden = j !== i; });
            if (bar) bar.style.transform = 'scaleX(' + ((i + 1) / steps.length) + ')';
            if (n) n.textContent = i + 1;
            if (total) total.textContent = steps.length;
            if (title) title.textContent = steps[i].dataset.title || '';
            root.toggleAttribute('data-last', i === steps.length - 1);
            if (back) back.hidden = i === 0;
            if (next) { next.hidden = i === steps.length - 1; next.disabled = false; }
            root.dispatchEvent(new CustomEvent('wz:enter', { detail: { index: i, step: steps[i] } }));
            if (byUser) {
                // land with the step's own heading at the top, so its choices and the Back/Next bar fill the screen
                const h = steps[i].querySelector('.wz-h');
                if (window.labScrollTo) window.labScrollTo(h || root, true);
                else (h || root).scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' });
                if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
            }
        }

        if (next) next.addEventListener('click', () => go(i + 1, true));
        if (back) back.addEventListener('click', () => go(i - 1, true));
        root.addEventListener('wz:goto', (e) => go(e.detail, true));
        // links to the walkthrough ("Build your detail" in the hero) land on its title, not a header's height below it
        if (root.id) document.querySelectorAll('a[href="#' + root.id + '"]').forEach((l) => l.addEventListener('click', (e) => {
            if (!window.labScrollTo) return;
            e.preventDefault();
            history.replaceState(null, '', '#' + root.id);
            window.labScrollTo(root.querySelector('.wz-head') || root, true);
        }));
        root.wz = { go, get index() { return i; }, setNext(on) { if (next) next.disabled = !on; } };
        go(0, false);
    });
})();

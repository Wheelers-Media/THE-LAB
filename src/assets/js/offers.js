// Offer cards and lines with data-offer-to="<ISO date>" hide themselves once that moment has passed,
// so an expired offer never stays on the page. Preview another date on a Vercel preview with ?promo-date=2026-12-26
(function () {
    'use strict';
    let now = Date.now();
    try {
        const q = new URLSearchParams(location.search).get('promo-date');
        if (q && !/(^|\.)thelabfsj\.ca$/.test(location.hostname)) {
            const d = Date.parse(/[zZ]|[+-]\d\d:\d\d$/.test(q) ? q : q + (q.length <= 10 ? 'T09:00:00-07:00' : '-07:00'));
            if (!isNaN(d)) now = d;
        }
    } catch (e) { /* use the real time */ }
    function run() {
        document.querySelectorAll('[data-offer-to]').forEach((el) => {
            const end = Date.parse(el.dataset.offerTo);
            if (!isNaN(end) && now > end) el.hidden = true;
        });
        document.querySelectorAll('.offers').forEach((sec) => {
            if (!sec.querySelector('.offer:not([hidden])')) sec.hidden = true;
        });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
})();

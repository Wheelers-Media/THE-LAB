// /book/: the Cal.com calendars embedded on our own site, so direct bookings stay on thelabfsj.ca and end on /booked/.
// ?type=detailing or ?type=eric opens that calendar straight away; links from service pages and Google/social use it.
(function () {
    const CAL = { detailing: 'https://cal.com/the-lab/detailing-drop-off', eric: 'https://cal.com/the-lab/eric-services' };
    const tabs = [...document.querySelectorAll('[data-cal]')];
    const wrap = document.querySelector('[data-cal-wrap]');
    const frame = document.querySelector('[data-cal-frame]');
    const fallback = document.querySelector('[data-cal-fallback]');
    let current = '';

    function open(type, scroll) {
        if (!CAL[type] || type === current) return;
        current = type;
        tabs.forEach((t) => t.setAttribute('aria-pressed', String(t.dataset.cal === type)));
        frame.src = `${CAL[type]}?embed=true`;
        fallback.href = CAL[type];
        wrap.hidden = false;
        if (scroll && window.labScrollTo) window.labScrollTo(wrap, true);
    }
    tabs.forEach((t) => t.addEventListener('click', () => open(t.dataset.cal, true)));
    const want = new URLSearchParams(location.search).get('type');
    if (CAL[want]) open(want, false);

    // messages from the embedded Cal.com page: its height (so the times are never cut off) and a finished booking
    let done = false;
    window.addEventListener('message', (e) => {
        let host = '';
        try { host = new URL(e.origin).hostname; } catch (err) { return; }
        if (!/(^|\.)cal\.com$/.test(host)) return;
        let s = '';
        try { s = typeof e.data === 'string' ? e.data : JSON.stringify(e.data); } catch (err) { return; }
        const d = typeof e.data === 'string' ? (() => { try { return JSON.parse(e.data); } catch (err) { return {}; } })() : (e.data || {});
        if (/__dimensionChanged/.test(s)) {
            const h = Number(d.data && d.data.iframeHeight);
            if (h > 300) frame.style.height = `${Math.ceil(h) + 8}px`;
            return;
        }
        if (done || !/bookingSuccessful/.test(s)) return;
        done = true;
        const type = current || 'eric';
        if (window.labTrack) window.labTrack('Schedule', { content_name: type === 'detailing' ? 'Detailing drop-off' : 'Eric services' });
        try { sessionStorage.setItem('labScheduled', '1'); } catch (err) { /* storage unavailable */ }
        const q = new URLSearchParams({ type });
        const start = findStart(d);
        if (start) q.set('startTime', start);
        setTimeout(() => { location.assign(`/booked/?${q}`); }, 1200);
    });
    function findStart(d, depth = 0) {
        if (!d || typeof d !== 'object' || depth > 4) return '';
        for (const k of ['startTime', 'date']) if (typeof d[k] === 'string' && !isNaN(Date.parse(d[k]))) return new Date(d[k]).toISOString();
        for (const v of Object.values(d)) { const hit = findStart(v, depth + 1); if (hit) return hit; }
        return '';
    }
})();

// Thank-you page that Cal.com redirects to after a booking (Redirect on booking: /booked/?type=detailing or ?type=eric).
// Cal.com forwards the booking details as URL parameters. Only the start time is used, to show the drop-off time,
// then every parameter is removed from the address bar so names and emails are never shared, bookmarked or sent anywhere.
(function () {
    // if Cal.com redirects inside the calendar embedded on our own page, show this page full size instead
    if (window.top !== window) { try { window.top.location.replace(location.href); return; } catch (err) { /* cross-site parent: stay in the frame */ } }
    const q = new URLSearchParams(location.search);
    const type = q.get('type') === 'detailing' || /detailing/.test(q.get('eventTypeSlug') || q.get('title') || '') ? 'detailing' : 'eric';
    const start = q.get('startTime') || q.get('start');
    const when = start && new Date(start);
    const el = document.querySelector('[data-when]');
    if (el && when && !isNaN(when)) {
        const day = when.toLocaleDateString('en-CA', { timeZone: 'America/Dawson_Creek', weekday: 'long', month: 'long', day: 'numeric' });
        const time = when.toLocaleTimeString('en-CA', { timeZone: 'America/Dawson_Creek', hour: 'numeric', minute: '2-digit' });
        el.textContent = `${type === 'detailing' ? 'Detailing drop-off' : 'Drop-off'}: ${day} at ${time}`;
        el.hidden = false;
    }
    if (type === 'detailing') document.querySelectorAll('[data-detailing]').forEach((item) => { item.hidden = false; });
    if (location.search) history.replaceState(null, '', location.pathname);

    // Meta pixel: count the booking once. The website's embedded calendar already sends Schedule when it sees the booking
    // (intake.js sets labScheduled); a booking made straight on Cal.com lands here without it.
    let seen = false;
    try { seen = sessionStorage.getItem('labScheduled') === '1'; sessionStorage.removeItem('labScheduled'); } catch (err) { /* storage unavailable */ }
    function track() { if (!seen && window.labTrack) window.labTrack('Schedule', { content_name: type === 'detailing' ? 'Detailing drop-off' : 'Eric services' }); }
    if (document.readyState === 'complete') track(); else window.addEventListener('load', track);
})();

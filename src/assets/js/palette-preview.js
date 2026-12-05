/* Palette preview (branch only, never merge): navy + teal from Color Hunt
   #0B132B / #1C2541 / #3A506B / #5BC0BE. A floating switch flips between
   the current black look and the navy look on any page. Choice is kept per browser. */
(function () {
    var KEY = 'lab-palette-preview';
    var css = [
        ':root{--ink:#0B132B;--panel:#1C2541;--line:#3A506B;--mute:#AEB9C9;--brand:#5BC0BE;--ice:#CFEFEE;}',
        /* page and big black blocks */
        'html,body{background:#0B132B !important;}',
        '.bg-black,.bg-\\[\\#000000\\],.bg-\\[\\#000\\]{background-color:#0B132B !important;}',
        '.bg-\\[\\#0D0D12\\],.bg-\\[\\#12121A\\],.bg-\\[\\#111115\\],.bg-\\[\\#0A0A0B\\]{background-color:#1C2541 !important;}',
        '.door,.page-hero,.tile,.vp-window,.dealer img{background-color:#0B132B !important;}',
        'header,.site-header,.site-bar,.site-drop,.site-drawer,.site-drawer-inner{background-color:#0B132B !important;}',
        '.promo-slide::after{background:linear-gradient(100deg,#0B132B 0%,#0B132B 78%,#1C2541 100%) !important;}',
        '.promo-media{background-color:#0B132B !important;}',
        '.border-\\[\\#1E1E28\\],.border-\\[\\#26282C\\]{border-color:#3A506B !important;}',
        /* teal actions need navy text (white on teal is 2.2:1) */
        '.lab-page .btn-primary,.seg button[aria-pressed="true"],.pcard-act,.cart-go,#byt-gateway #byt-find,.pdp-next,.site-book,.site-drawer-cta .primary,.site-sub-search button,.site-search-go,.pdp-sticky button,.bg-labBlue,.bg-\\[\\#144FCC\\]{background-color:#5BC0BE !important;color:#0B132B !important;}',
        '.lab-page .btn-primary:hover,.site-book:hover,.cart-go:hover,.pdp-next:hover,.hover\\:bg-\\[\\#0F3FA6\\]:hover,.bg-\\[\\#0F3FA6\\]{background-color:#7FD1CF !important;color:#0B132B !important;}',
        '.text-labBlue,.text-\\[\\#144FCC\\]{color:#5BC0BE !important;}',
        '.peer:checked ~ .peer-checked\\:bg-\\[\\#144FCC\\]{background-color:#5BC0BE !important;}',
        '.peer:checked ~ .peer-checked\\:border-\\[\\#144FCC\\]{border-color:#5BC0BE !important;}'
    ].join('\n');

    var style = document.createElement('style');
    style.id = 'lab-palette-preview-css';
    style.textContent = css;

    function on() { try { return localStorage.getItem(KEY) !== 'current'; } catch (e) { return true; } }
    function apply(navy) {
        if (navy) { if (!style.isConnected) document.head.appendChild(style); }
        else if (style.isConnected) style.remove();
        if (btn) {
            btn.querySelector('[data-k="navy"]').setAttribute('aria-pressed', String(navy));
            btn.querySelector('[data-k="current"]').setAttribute('aria-pressed', String(!navy));
        }
    }

    var btn;
    apply(on());

    function mount() {
        btn = document.createElement('div');
        btn.setAttribute('role', 'group');
        btn.setAttribute('aria-label', 'Colour preview');
        btn.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:99999;display:flex;gap:4px;padding:4px;border-radius:10px;background:rgba(10,10,11,.92);border:1px solid #3A506B;font:700 12px Barlow,sans-serif;letter-spacing:.08em;text-transform:uppercase;box-shadow:0 8px 24px rgba(0,0,0,.4)';
        btn.innerHTML =
            '<button data-k="current" style="min-height:40px;padding:0 12px;border:0;border-radius:8px;cursor:pointer;font:inherit;letter-spacing:inherit">Current</button>' +
            '<button data-k="navy" style="min-height:40px;padding:0 12px;border:0;border-radius:8px;cursor:pointer;font:inherit;letter-spacing:inherit">Navy + teal</button>';
        var s = document.createElement('style');
        s.textContent = '[aria-label="Colour preview"] button{background:transparent;color:#B4B8BF;transition:transform 150ms ease-out}[aria-label="Colour preview"] button:active{transform:scale(.97)}[aria-label="Colour preview"] button[aria-pressed="true"]{background:#F2F4F7;color:#0A0A0B}';
        document.head.appendChild(s);
        btn.addEventListener('click', function (e) {
            var k = e.target.closest('button'); if (!k) return;
            var navy = k.getAttribute('data-k') === 'navy';
            try { localStorage.setItem(KEY, navy ? 'navy' : 'current'); } catch (err) {}
            apply(navy);
        });
        document.body.appendChild(btn);
        apply(on());
    }
    if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);
})();

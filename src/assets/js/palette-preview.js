/* Palette preview (branch only, never merge). Black base stays. A switch in the
   bottom-left compares accent systems on any page. Choice is kept per browser. */
(function () {
    var KEY = 'lab-palette-preview-v2';
    var BTN = '.lab-page .btn-primary,.seg button[aria-pressed="true"],.pcard-act,.cart-go,#byt-gateway #byt-find,.pdp-next,.site-book,.site-drawer-cta .primary,.site-sub-search button,.site-search-go,.pdp-sticky button,.bg-labBlue,.bg-\\[\\#144FCC\\]';
    var BTN_HOVER = '.lab-page .btn-primary:hover,.site-book:hover,.cart-go:hover,.pdp-next:hover,.hover\\:bg-\\[\\#0F3FA6\\]:hover,.bg-\\[\\#0F3FA6\\]';
    var TXT = '.text-labBlue,.text-\\[\\#144FCC\\]';
    var QUIET = ':root{--ice:#E6E8EC;--amber:#C9CED6;}';

    function sys(btnBg, btnText, hoverBg, txt, hot, extra) {
        return [
            ':root{--brand:' + btnBg + ';--hot:' + hot + ';}',
            QUIET,
            BTN + '{background-color:' + btnBg + ' !important;color:' + btnText + ' !important;}',
            BTN_HOVER + '{background-color:' + hoverBg + ' !important;color:' + btnText + ' !important;}',
            TXT + '{color:' + txt + ' !important;}',
            extra || ''
        ].join('\n');
    }

    var SYSTEMS = {
        current: { label: 'Current', css: '' },
        mono: { label: 'Mono + orange', css: sys('#F2F4F7', '#0A0A0B', '#FFFFFF', '#F2F4F7', '#FF8A1F') },
        amber: { label: 'All orange', css: sys('#FF8A1F', '#0A0A0B', '#FFA04A', '#FF8A1F', '#FF8A1F') },
        blue: { label: 'All blue', css: sys('#2F6BFF', '#FFFFFF', '#1F55DB', '#7FA6FF', '#7FA6FF') }
    };
    var ORDER = ['current', 'mono', 'amber', 'blue'];

    var style = document.createElement('style');
    style.id = 'lab-palette-preview-css';
    function pick() { try { var v = localStorage.getItem(KEY); return SYSTEMS[v] ? v : 'mono'; } catch (e) { return 'mono'; } }
    var bar;
    function apply(k) {
        style.textContent = SYSTEMS[k].css;
        if (!style.isConnected) document.head.appendChild(style);
        if (bar) bar.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.k === k)); });
    }
    apply(pick());

    function mount() {
        bar = document.createElement('div');
        bar.setAttribute('role', 'group');
        bar.setAttribute('aria-label', 'Colour preview');
        bar.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:99999;display:flex;flex-wrap:wrap;gap:4px;max-width:calc(100vw - 110px);padding:4px;border-radius:10px;background:rgba(10,10,11,.94);border:1px solid #3A3D44;font:700 12px Barlow,sans-serif;letter-spacing:.08em;text-transform:uppercase;box-shadow:0 8px 24px rgba(0,0,0,.5)';
        bar.innerHTML = ORDER.map(function (k) {
            return '<button data-k="' + k + '" style="min-height:40px;padding:0 12px;border:0;border-radius:8px;cursor:pointer;font:inherit;letter-spacing:inherit">' + SYSTEMS[k].label + '</button>';
        }).join('');
        var s = document.createElement('style');
        s.textContent = '[aria-label="Colour preview"] button{background:transparent;color:#B4B8BF;transition:transform 150ms ease-out}[aria-label="Colour preview"] button:active{transform:scale(.97)}[aria-label="Colour preview"] button[aria-pressed="true"]{background:#F2F4F7;color:#0A0A0B}';
        document.head.appendChild(s);
        bar.addEventListener('click', function (e) {
            var b = e.target.closest('button'); if (!b) return;
            try { localStorage.setItem(KEY, b.dataset.k); } catch (err) {}
            apply(b.dataset.k);
        });
        document.body.appendChild(bar);
        apply(pick());
    }
    if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);
})();

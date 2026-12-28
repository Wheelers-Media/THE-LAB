// the LAB - Dynamic Store Engine
document.addEventListener("DOMContentLoaded", async () => {
    initCart();
    initVehicleSelector();
    
    // Fetch live data from Shopify
    if (window.initShopifyCatalog) {
        await window.initShopifyCatalog();
    }
    
    if (document.getElementById("product-grid")) {
        initStore();
    }
    if (document.getElementById("pdp-container")) {
        initPDP();
    }
});

/* --- CART LOGIC --- */
let cart = JSON.parse(localStorage.getItem("lab_cart")) || [];
cart.forEach(item => {
    if (!item.cartItemId) item.cartItemId = item.id + "_default";
});

function saveCart() {
    localStorage.setItem("lab_cart", JSON.stringify(cart));
    updateCartUI();
}

// A part with its own page links there (Google can list it); a part added since the last deploy falls back to the shared product page
function partPageUrl(p) {
    const slug = window.LAB_PART_PAGES && window.LAB_PART_PAGES[p.id];
    return slug ? `/store/parts/${slug}/` : `/store/product/?id=${encodeURIComponent(p.id)}`;
}

function addToCart(productId, quantity = 1, customAttributes = {}, variantOverride = null) {
    const product = window.storeCatalog.find(p => p.id === productId);
    if (!product) return;

    // Use override if provided (e.g., specific tune level variant), else default
    const resolvedVariantId = variantOverride?.id || product.variantId;
    const resolvedPrice    = variantOverride?.price !== undefined ? variantOverride.price : product.price;
    const resolvedTitle    = variantOverride?.title ? `${product.name} - ${variantOverride.title}` : product.name;

    // Encode custom attributes safely supporting Unicode (like em-dash)
    const encodeUnicodeBase64 = (str) => {
        try {
            return btoa(unescape(encodeURIComponent(str)));
        } catch (e) {
            // Fallback for modern environments if unescape is somehow removed
            return btoa(String.fromCharCode(...new TextEncoder().encode(str)));
        }
    };

    const attrKey = Object.keys(customAttributes).length > 0 ? encodeUnicodeBase64(JSON.stringify(customAttributes)) : "default";
    const cartItemId = resolvedVariantId + "_" + attrKey;

    const existing = cart.find(item => item.cartItemId === cartItemId);
    if (existing) {
        existing.quantity += quantity;
    } else {
        cart.push({
            ...product,
            name: resolvedTitle,
            variantId: resolvedVariantId,
            price: resolvedPrice,
            quantity,
            customAttributes,
            cartItemId
        });
    }
    saveCart();
    openCart();
    if (window.labTrack) window.labTrack('AddToCart', {
        content_ids: [String(resolvedVariantId).split('/').pop()], content_name: resolvedTitle, content_type: 'product',
        value: Number(resolvedPrice) * quantity || 0, currency: 'CAD'
    });
}

function removeFromCart(cartItemId) {
    cart = cart.filter(item => item.cartItemId !== cartItemId);
    saveCart();
}

function updateQuantity(cartItemId, delta) {
    const item = cart.find(i => i.cartItemId === cartItemId);
    if (item) {
        item.quantity += delta;
        if (item.quantity <= 0) removeFromCart(cartItemId);
        else saveCart();
    }
}

function initCart() {
    // Inject Cart Flyout DOM
    const flyoutHTML = `
        <div id="cart-overlay" class="fixed inset-0 bg-black/80 backdrop-blur-sm z-[200] hidden opacity-0 transition-opacity"></div>
        <div id="cart-flyout" role="dialog" aria-modal="true" aria-label="Your cart" inert class="cart fixed top-0 right-0 h-full w-full max-w-md shadow-2xl z-[201] transform translate-x-full transition-transform duration-300 flex flex-col">
            <div class="cart-head">
                <h2 class="cart-title">Your Cart</h2>
                <button onclick="closeCart()" class="cart-x" aria-label="Close cart">
                    <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
                </button>
            </div>
            <div id="cart-items" class="cart-items flex-1 overflow-y-auto"></div>
            <div class="cart-foot">
                <div class="cart-sub">
                    <span>Subtotal</span>
                    <span id="cart-subtotal">$0.00</span>
                </div>
                <button onclick="handleCheckout()" class="cart-go">
                    Checkout Securely →
                </button>
                <p class="cart-note">Shipping and taxes are added at checkout. <a href="/shipping/">See shipping rates</a></p>
                <p class="cart-note">Secure checkout via Shopify</p>
            </div>
        </div>
    `;
    document.body.insertAdjacentHTML('beforeend', flyoutHTML);

    const cartBtn = document.getElementById("cart-btn");
    if (cartBtn) cartBtn.addEventListener("click", openCart);
    
    document.getElementById("cart-overlay").addEventListener("click", closeCart);
    updateCartUI();
    // the header cart button on other pages sends people here with ?cart=1
    if (new URLSearchParams(location.search).get('cart') === '1') openCart();
}

var cartReturnFocus = null;

// Tab stays inside the open cart and Escape closes it; the closed cart is inert so the keyboard cannot reach it off-screen
function cartKeys(e) {
    if (e.key === 'Escape') { closeCart(); return; }
    if (e.key !== 'Tab') return;
    const fly = document.getElementById("cart-flyout");
    const f = [...fly.querySelectorAll('button:not([disabled]), a[href]')].filter((b) => b.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
}

function openCart() {
    const fly = document.getElementById("cart-flyout");
    cartReturnFocus = document.activeElement;
    document.getElementById("cart-overlay").classList.remove("hidden");
    // trigger reflow
    void document.getElementById("cart-overlay").offsetWidth;
    document.getElementById("cart-overlay").classList.remove("opacity-0");
    fly.inert = false;
    fly.classList.remove("translate-x-full");
    document.documentElement.classList.add("cart-open");
    document.addEventListener("keydown", cartKeys);
    const x = fly.querySelector(".cart-x");
    if (x) x.focus({ preventScroll: true });
}

function closeCart() {
    document.getElementById("cart-overlay").classList.add("opacity-0");
    const fly = document.getElementById("cart-flyout");
    fly.classList.add("translate-x-full");
    fly.inert = true;
    document.documentElement.classList.remove("cart-open");
    document.removeEventListener("keydown", cartKeys);
    if (cartReturnFocus && cartReturnFocus.focus) cartReturnFocus.focus({ preventScroll: true });
    setTimeout(() => document.getElementById("cart-overlay").classList.add("hidden"), 300);
}

function updateCartUI() {
    const countBadge = document.getElementById("cart-count");
    const bottomBadge = document.getElementById("bottom-nav-cart-badge");
    const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
    
    if (countBadge) {
        countBadge.textContent = totalItems;
        countBadge.classList.toggle("hidden", totalItems === 0);
    }
    if (bottomBadge) {
        bottomBadge.textContent = totalItems;
        bottomBadge.classList.toggle("hidden", totalItems === 0);
    } 

    const itemsContainer = document.getElementById("cart-items");
    if (!itemsContainer) return;

    // nothing to check out: the button is off and the empty cart points at the parts
    const go = document.querySelector("#cart-flyout .cart-go");
    if (go) go.disabled = cart.length === 0;

    if (cart.length === 0) {
        itemsContainer.innerHTML = `<p class="cart-empty">Your cart is empty.</p><a class="cart-shop" href="/store/catalog/">Shop all parts</a>`;
        document.getElementById("cart-subtotal").innerHTML = `<span data-price-cad="0.00">$0.00 CAD</span>`;
        return;
    }

    let subtotal = 0;
    itemsContainer.innerHTML = cart.map(item => {
        subtotal += item.price * item.quantity;
        let attrHtml = '';
        if (item.customAttributes && Object.keys(item.customAttributes).length > 0) {
            attrHtml = Object.entries(item.customAttributes).map(([k, v]) => `<p class="cart-attr">${k}: ${v}</p>`).join('');
        }
        return `
            <div class="cart-row">
                <img src="${item.image}" alt="${item.name}">
                <div>
                    <h3 class="cart-name">${item.name}</h3>
                    ${attrHtml}
                    <p class="cart-price" data-price-cad="${item.price}" data-variant-id="${item.variantId || ''}">$${item.price.toFixed(2)} CAD</p>
                    <div class="cart-qty">
                        <button onclick="updateQuantity('${item.cartItemId}', -1)" aria-label="Decrease quantity">-</button>
                        <span>${item.quantity}</span>
                        <button onclick="updateQuantity('${item.cartItemId}', 1)" aria-label="Increase quantity">+</button>
                    </div>
                </div>
            </div>
        `;
    }).join("");

    // Append Upsells (Customers Also Purchased)
    const upsells = getCartUpsells();
    if (upsells.length > 0) {
        itemsContainer.innerHTML += `
            <div>
                <h4 class="cart-up-title">Customers Also Purchased</h4>
                <div>
                    ${upsells.map(u => `
                        <div class="cart-up">
                            <img src="${u.image}" alt="${u.name}">
                            <div>
                                <h5>${u.name}</h5>
                                ${u.priceVaries
                                    ? `<div class="cart-price" data-price-from-cad="${u.fromPrice}" data-variant-id="${u.fromVariantId}">From $${u.fromPrice.toFixed(2)} CAD</div>`
                                    : `<div class="cart-price" data-price-cad="${u.price}" data-variant-id="${u.variantId || ''}">$${u.price.toFixed(2)} CAD</div>`}
                            </div>
                            ${u.needsChoice
                                ? `<a href="${partPageUrl(u)}" class="cart-add cart-add--link" aria-label="Choose options for ${u.name.replace(/"/g, '&quot;')}">Choose</a>`
                                : `<button onclick="addToCart('${u.id}')" class="cart-add">Add</button>`}
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    }

    document.getElementById("cart-subtotal").innerHTML = `<span data-price-cad="${subtotal.toFixed(2)}" data-price-items="${cart.map(i => (i.variantId || '') + ':' + i.price + ':' + i.quantity).join(',')}">$${subtotal.toFixed(2)} CAD</span>`;
    
    // Apply currency format to cart items
    if (window.setCurrency) {
        window.setCurrency(localStorage.getItem('theLab_currency') || 'CAD', true);
    }
}

function getCartUpsells() {
    if (!window.storeCatalog || window.storeCatalog.length === 0 || cart.length === 0) return [];
    
    const cartIds = new Set(cart.map(item => item.id));
    let candidates = window.storeCatalog.filter(p => !cartIds.has(p.id) && p.available !== false);
    
    const isTuningCart = cart.some(item => item.category === 'Tuning & Electronics' || item.name.toLowerCase().includes('tune'));
    const isExhaustCart = cart.some(item => item.category === 'Exhaust Systems' || item.name.toLowerCase().includes('exhaust'));
    const isEGRCart = cart.some(item => item.name.toLowerCase().includes('egr') || item.name.toLowerCase().includes('ccv') || item.category === 'Hard Parts');
    const isModCart = isTuningCart || isExhaustCart || isEGRCart;

    // Identify target vehicle from activeVehicle or guess from cart items
    let targetMake = window.activeVehicle ? window.activeVehicle.make : null;
    let targetEngine = window.activeVehicle ? window.activeVehicle.engine : null;
    
    if (!targetMake && cart[0].makes && cart[0].makes.length > 0) {
        targetMake = cart[0].makes[0];
        targetEngine = cart[0].engine;
    }
    
    // Filter candidates by fitment if we have a target
    if (targetMake && targetMake !== 'Universal') {
        candidates = candidates.filter(p => {
            if (p.makes && p.makes.length > 0 && !p.makes.includes('Universal') && !p.makes.includes(targetMake)) return false;
            // Strict engine matching
            if (targetEngine && targetEngine !== 'Universal' && p.engine && p.engine !== 'Universal') {
                const searchVol = targetEngine.toLowerCase().split(' ')[0]; // e.g., "6.7l"
                if (!p.engine.toLowerCase().includes(searchVol)) return false;
            }
            return true;
        });
    }

    let upsells = [];
    
    if (isExhaustCart) {
        // Buying Exhaust -> Suggest Tuning, EGR/CCV, Exhaust Tip
        const tunes = candidates.filter(p => p.category === 'Tuning & Electronics' || p.name.toLowerCase().includes('tune'));
        if (tunes.length > 0) upsells.push(tunes[0]);
        
        const egrCcv = candidates.filter(p => p.name.toLowerCase().includes('egr') || p.name.toLowerCase().includes('ccv'));
        if (egrCcv.length > 0) upsells.push(egrCcv[0]);
        
        const tips = candidates.filter(p => p.name.toLowerCase().includes('tip'));
        if (tips.length > 0) upsells.push(tips[0]);
    } else if (isEGRCart || isTuningCart) {
        // Buying Engine Mods or Tuning -> Suggest Tuning (if not in cart), Exhaust, and CTS3 Monitor
        if (!isTuningCart) {
            const tunes = candidates.filter(p => p.category === 'Tuning & Electronics' || p.name.toLowerCase().includes('tune'));
            if (tunes.length > 0) upsells.push(tunes[0]);
        }
        
        if (!isExhaustCart) {
            const exhausts = candidates.filter(p => p.category === 'Exhaust Systems' || p.name.toLowerCase().includes('exhaust'));
            if (exhausts.length > 0) upsells.push(exhausts[0]);
        }
        
        const cts3 = candidates.find(p => p.name.includes('CTS3'));
        if (cts3 && upsells.length < 3) upsells.push(cts3);

        const egrs = candidates.filter(p => p.name.toLowerCase().includes('egr') || p.name.toLowerCase().includes('ccv'));
        if (!isEGRCart && egrs.length > 0 && upsells.length < 3) upsells.push(egrs[0]);
    }
    
    // Fill any remaining slots with related category items
    if (upsells.length < 3) {
        const firstCategory = cart[0].category;
        const related = candidates.filter(p => p.category === firstCategory && !upsells.some(u => u.id === p.id));
        upsells = upsells.concat(related.slice(0, 3 - upsells.length));
    }

    // Fallback: Fill remaining slots with completely different items
    if (upsells.length < 3) {
        const firstCategory = cart[0].category;
        const related = candidates.filter(p => p.category !== firstCategory && !upsells.some(u => u.id === p.id));
        upsells = upsells.concat(related.slice(0, 3 - upsells.length));
    }
    
    return upsells.slice(0, 3);
}

function handleCheckout() {
    if (cart.length === 0) return alert("Your cart is empty.");
    
    const btn = document.querySelector("#cart-flyout button[onclick='handleCheckout()']");
    if (btn) btn.textContent = "Connecting to Shopify...";
    
    window.createShopifyCheckout(cart);
}

// Global Image Zoom Logic (Amazon Style)
window.zoomFollow = function(e, el) {
    const img = el.querySelector('img');
    if (!img) return;
    const rect = el.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    img.style.transformOrigin = `${x}% ${y}%`;
    img.style.transform = 'scale(2)'; // 2x Zoom level
};

window.zoomReset = function(el) {
    const img = el.querySelector('img');
    if (!img) return;
    img.style.transformOrigin = 'center center';
    img.style.transform = 'scale(1)';
};

/* --- STORE GRID & FILTER LOGIC --- */
let activeFilters = {
    makes: [],
    categories: [],
    engines: [],
    brands: [],
    year: null,
    searchQuery: "",
    sortBy: "best"
};

window.toggleFilters = function() {
    const sidebar = document.querySelector('aside.w-full.md\\:w-72');
    const toggleBtn = document.getElementById('toggle-filters-btn');
    const toggleText = document.getElementById('toggle-filters-text');
    const gridDiv = document.getElementById('product-grid');
    
    if (sidebar) {
        if (sidebar.classList.contains('hidden')) {
            sidebar.classList.remove('hidden');
            if (toggleText) toggleText.textContent = 'Hide Filters';
            if (gridDiv) gridDiv.classList.replace('lg:grid-cols-4', 'lg:grid-cols-3');
        } else {
            sidebar.classList.add('hidden');
            if (toggleText) toggleText.textContent = 'Show Filters';
            if (gridDiv) gridDiv.classList.replace('lg:grid-cols-3', 'lg:grid-cols-4');
        }
    }
};

// Helper for matching selected vehicle/dropdown engines to product engine specifications
function enginesMatch(selected, product) {
    if (product === "Universal") return true;
    if (!selected) return true;
    
    const selLower = selected.toLowerCase();
    const prodLower = product.toLowerCase();
    
    const getSpecs = (str) => {
        const displacementMatch = str.match(/(\d+\.\d+)l?/i);
        const brandMatch = str.match(/(cummins|powerstroke|duramax|ecodiesel)/i);
        return {
            displacement: displacementMatch ? displacementMatch[1] : null,
            brand: brandMatch ? brandMatch[1].toLowerCase() : null
        };
    };
    
    const selSpecs = getSpecs(selLower);
    const prodSpecs = getSpecs(prodLower);
    
    if (!selSpecs.brand || !prodSpecs.brand) {
        return selLower.includes(prodLower) || prodLower.includes(selLower);
    }
    
    if (selSpecs.brand !== prodSpecs.brand) return false;
    
    if (selSpecs.displacement && prodSpecs.displacement) {
        return selSpecs.displacement === prodSpecs.displacement;
    }
    
    return true;
}


/* --- VEHICLE SELECTOR ENGINE --- */
const V_DATA = {
    "Ram": {
        models: ["2500", "3500"],
        engines: ["6.7L Cummins"]
    },
    "Ford": {
        models: ["F-250", "F-350", "F-150", "Expedition"],
        engines: ["6.7L Powerstroke", "6.4L Powerstroke", "6.0L Powerstroke", "3.0L Powerstroke"]
    },
    "Chevy": {
        models: ["Silverado 2500HD", "Silverado 3500HD", "Colorado"],
        engines: ["6.6L Duramax", "3.0L Duramax", "2.8L Duramax"]
    },
    "GMC": {
        models: ["Sierra 2500HD", "Sierra 3500HD", "Canyon"],
        engines: ["6.6L Duramax", "3.0L Duramax", "2.8L Duramax"]
    },
    "Jeep": {
        models: ["Grand Cherokee", "Gladiator"],
        engines: ["3.0L EcoDiesel"]
    },
    "Nissan": {
        models: ["Titan XD"],
        engines: ["5.0L Cummins"]
    }
};

let activeVehicle = JSON.parse(sessionStorage.getItem('lab_active_vehicle')) || null;

window.setActiveVehicle = function(vehicle) {
    activeVehicle = vehicle;
};

// One quiet line above the catalog when the chosen truck has a power package. It never hides parts.
// The engine-to-package list lives in vehicle-selector.js (window.labPackageUrl).
function renderPackageBanner() {
    const el = document.getElementById('pp-banner');
    if (!el) return;
    let engine = '';
    try { engine = (JSON.parse(sessionStorage.getItem('lab_active_vehicle')) || {}).engine || ''; } catch (e) {}
    const url = typeof window.labPackageUrl === 'function' ? window.labPackageUrl(engine) : null;
    if (!url) { el.hidden = true; el.textContent = ''; return; }
    el.textContent = '';
    el.appendChild(document.createTextNode('Want the whole build? '));
    const a = document.createElement('a');
    a.href = url;
    a.textContent = 'Start a power package for your truck';
    el.appendChild(a);
    el.appendChild(document.createTextNode('.'));
    el.hidden = false;
}

/* Currency: window.setCurrency lives in chrome.js (loaded on every page). */

function initVehicleSelector() {
    const hero = document.getElementById("vehicle-selector-hero");
    const sYear = document.getElementById("vs-year");
    const sMake = document.getElementById("vs-make");
    const sModel = document.getElementById("vs-model");
    const sEngine = document.getElementById("vs-engine");
    const btnSubmit = document.getElementById("vs-submit");
    
    if (!hero || !sYear) return;

    if (sYear.options.length === 1) {
        for (let y = 2026; y >= 1990; y--) {
            sYear.add(new Option(y, y));
        }
    }

    sYear.addEventListener('change', () => {
        sMake.innerHTML = '<option value="">Make</option>';
        sModel.innerHTML = '<option value="">Model</option>';
        sEngine.innerHTML = '<option value="">Engine</option>';
        btnSubmit.disabled = true;
        sModel.disabled = true;
        sEngine.disabled = true;
        
        if (sYear.value) {
            Object.keys(V_DATA).forEach(make => sMake.add(new Option(make, make)));
            sMake.disabled = false;
        } else {
            sMake.disabled = true;
        }
    });

    sMake.addEventListener('change', () => {
        sModel.innerHTML = '<option value="">Model</option>';
        sEngine.innerHTML = '<option value="">Engine</option>';
        btnSubmit.disabled = true;
        sEngine.disabled = true;

        if (sMake.value) {
            V_DATA[sMake.value].models.forEach(m => sModel.add(new Option(m, m)));
            sModel.disabled = false;
        } else {
            sModel.disabled = true;
        }
    });

    sModel.addEventListener('change', () => {
        sEngine.innerHTML = '<option value="">Engine</option>';
        btnSubmit.disabled = true;

        if (sModel.value) {
            V_DATA[sMake.value].engines.forEach(e => sEngine.add(new Option(e, e)));
            sEngine.disabled = false;
        } else {
            sEngine.disabled = true;
        }
    });

    sEngine.addEventListener('change', () => {
        btnSubmit.disabled = !sEngine.value;
    });

    btnSubmit.addEventListener('click', () => {
        const vehicle = {
            year: parseInt(sYear.value),
            make: sMake.value,
            model: sModel.value,
            engine: sEngine.value
        };
        sessionStorage.setItem('lab_active_vehicle', JSON.stringify(vehicle));
        
        const modal = document.getElementById('vehicle-selector-modal');
        if (modal) modal.classList.add('hidden');
        
        if (window.location.pathname.includes('/catalog')) {
            window.activeVehicle = vehicle;
            if (typeof populateSidebarFilters === 'function') populateSidebarFilters();
            renderPackageBanner();
            
            // Re-apply checked states
            document.querySelectorAll('.store-filter').forEach(cb => {
                const type = cb.dataset.type;
                const val = cb.value;
                if (type === 'make' && activeFilters.makes.includes(val)) cb.checked = true;
                if (type === 'category' && activeFilters.categories.includes(val)) cb.checked = true;
                if (type === 'engine' && activeFilters.engines.includes(val)) cb.checked = true;
                if (type === 'brand' && activeFilters.brands.includes(val)) cb.checked = true;
            });
            
            // Re-bind listeners for newly rendered checkboxes
            document.querySelectorAll('.store-filter').forEach(checkbox => {
                checkbox.addEventListener('change', (e) => {
                    const val = e.target.value;
                    const type = e.target.dataset.type;
                    if (type === 'make') {
                        if (e.target.checked) { if (!activeFilters.makes.includes(val)) activeFilters.makes.push(val); }
                        else activeFilters.makes = activeFilters.makes.filter(m => m !== val);
                    } else if (type === 'category') {
                        if (e.target.checked) { if (!activeFilters.categories.includes(val)) activeFilters.categories.push(val); }
                        else activeFilters.categories = activeFilters.categories.filter(c => c !== val);
                    } else if (type === 'engine') {
                        if (e.target.checked) { if (!activeFilters.engines.includes(val)) activeFilters.engines.push(val); }
                        else activeFilters.engines = activeFilters.engines.filter(x => x !== val);
                    } else if (type === 'brand') {
                        if (e.target.checked) { if (!activeFilters.brands.includes(val)) activeFilters.brands.push(val); }
                        else activeFilters.brands = activeFilters.brands.filter(b => b !== val);
                    }
                    renderProducts();
                });
            });
            if (typeof renderProducts === 'function') renderProducts();
        } else {
            window.location.href = '/store/catalog/';
        }
    });
}

// ═══════════════════════════════════════════════════════════════
// DYNAMIC SIDEBAR POPULATION
// ═══════════════════════════════════════════════════════════════
function buildFilterCheckbox(value, dataType, label, count) {
    const id = `filter-${dataType}-${value.replace(/[\s\/&.]+/g, '-')}`;
    return `
        <label class="fopt" for="${id}">
            <input type="checkbox" value="${value}" data-type="${dataType}" id="${id}"
                class="store-filter fopt-box">
            <span class="fopt-label">${label}</span>
            <span class="fopt-n">${count}</span>
        </label>`;
}

function populateSidebarFilters() {
    const opts = window.catalogFilterOptions;
    if (!opts) return;

    let catalog = window.storeCatalog;

    // Strict override: if a vehicle is pinned, only count products that fit it
    if (activeVehicle) {
        const vMake = activeVehicle.make === "GMC" ? "Chevy" : activeVehicle.make;
        catalog = catalog.filter(p => {
            const makeMatch = p.makes.includes(vMake) || p.makes.includes("Universal");
            const engMatch = enginesMatch(activeVehicle.engine, p.engine);
            const yearMatch = activeVehicle.year >= p.years[0] && activeVehicle.year <= p.years[1];
            let modelMatch = true;
            if (activeVehicle.model) {
                const pModels = p.models || [];
                modelMatch = pModels.includes(activeVehicle.model) || pModels.includes("Universal") || pModels.length === 0;
            }
            return makeMatch && engMatch && yearMatch && modelMatch;
        });
    }

    // Count products per filter value
    function countBy(field, value) {
        if (field === 'makes') {
            return catalog.filter(p => p.makes.includes(value)).length;
        }
        return catalog.filter(p => p[field] === value).length;
    }

    // Categories
    const catGroup = document.getElementById('filter-category-group');
    if (catGroup) {
        catGroup.innerHTML = opts.categories
            .map(c => buildFilterCheckbox(c, 'category', c, countBy('category', c)))
            .join('');
    }

    // Makes
    const makeGroup = document.getElementById('filter-make-group');
    if (makeGroup) {
        makeGroup.innerHTML = opts.makes
            .filter(m => m !== 'Universal')
            .map(m => buildFilterCheckbox(m, 'make', m, countBy('makes', m)))
            .join('');
    }

    // Engines
    const engGroup = document.getElementById('filter-engine-group');
    if (engGroup) {
        engGroup.innerHTML = opts.engines
            .map(e => buildFilterCheckbox(e, 'engine', e, countBy('engine', e)))
            .join('');
    }

    // Brands
    const brandGroup = document.getElementById('filter-brand-group');
    if (brandGroup) {
        brandGroup.innerHTML = opts.brands
            .map(b => buildFilterCheckbox(b, 'brand', b, countBy('brand', b)))
            .join('');
    }
}

// ═══════════════════════════════════════════════════════════════
// ACCORDION COLLAPSE
// ═══════════════════════════════════════════════════════════════
function initAccordions() {
    document.querySelectorAll('.filter-accordion-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const targetId = btn.getAttribute('data-target');
            const target = document.getElementById(targetId);
            if (!target) return;

            const isHidden = target.classList.contains('hidden');
            target.classList.toggle('hidden', !isHidden);
            
            const chevron = btn.querySelector('svg');
            if (chevron) {
                chevron.style.transform = isHidden ? '' : 'rotate(-90deg)';
            }
        });
    });
}

// ═══════════════════════════════════════════════════════════════
// ACTIVE FILTER CHIPS
// ═══════════════════════════════════════════════════════════════
function updateActiveChips() {
    const bar = document.getElementById('active-filters-bar');
    if (!bar) return;

    const allActive = [
        ...activeFilters.makes.map(v => ({ type: 'make', value: v })),
        ...activeFilters.categories.map(v => ({ type: 'category', value: v })),
        ...activeFilters.engines.map(v => ({ type: 'engine', value: v })),
        ...activeFilters.brands.map(v => ({ type: 'brand', value: v })),
        ...(activeFilters.year ? [{ type: 'year', value: String(activeFilters.year) }] : [])
    ];

    if (allActive.length === 0) {
        bar.classList.add('hidden');
        bar.classList.remove('flex');
        bar.innerHTML = '';
        return;
    }

    bar.classList.remove('hidden');
    bar.classList.add('flex');
    bar.innerHTML = allActive.map(chip => `
        <button data-chip-type="${chip.type}" data-chip-value="${chip.value}"
            class="chip" aria-label="Remove filter ${chip.value}">
            ${chip.value}
            <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
        </button>
    `).join('');

    // Bind chip removal
    bar.querySelectorAll('button[data-chip-type]').forEach(chip => {
        chip.addEventListener('click', () => {
            const type = chip.dataset.chipType;
            const val = chip.dataset.chipValue;

            if (type === 'make') activeFilters.makes = activeFilters.makes.filter(v => v !== val);
            if (type === 'category') activeFilters.categories = activeFilters.categories.filter(v => v !== val);
            if (type === 'engine') activeFilters.engines = activeFilters.engines.filter(v => v !== val);
            if (type === 'brand') activeFilters.brands = activeFilters.brands.filter(v => v !== val);
            if (type === 'year') { activeFilters.year = null; const yi = document.getElementById('filter-year'); if (yi) yi.value = ''; }

            // Uncheck the matching sidebar checkbox
            const cbId = `filter-${type}-${val.replace(/[\s\/&.]+/g, '-')}`;
            const cb = document.getElementById(cbId);
            if (cb) cb.checked = false;

            renderProducts();
        });
    });
}

// ═══════════════════════════════════════════════════════════════
// INIT STORE (master wiring function)
// ═══════════════════════════════════════════════════════════════
function initStore() {
    // 1. Populate sidebar from catalog data
    populateSidebarFilters();
    renderPackageBanner();
    initAccordions();

    const params = new URLSearchParams(window.location.search);
    const urlMake = params.get("make");
    let urlCategory = params.get("category");
    if (window.isTuningPortal) urlCategory = "Tuning & Electronics";
    let urlBrand = params.get("brand");
    const urlPlatform = params.get("platform");

    if (urlPlatform) {
        if (urlPlatform.toLowerCase() === 'ezlynk') urlBrand = "EZ LYNK";
        if (urlPlatform.toLowerCase() === 'hptuners') urlBrand = "HP Tuners";
        if (urlPlatform.toLowerCase() === 'mm3') urlBrand = "MM3";
        if (urlPlatform.toLowerCase() === 'efilive') urlBrand = "EFI Live";
        if (urlPlatform.toLowerCase() === 'sct') urlBrand = "SCT";
        if (urlPlatform.toLowerCase() === 'gdp') urlBrand = "GDP Products";
    }

    // 3. Pre-check from active vehicle
    if (activeVehicle) {
        const vMake = activeVehicle.make;
        if (!activeFilters.makes.includes(vMake)) activeFilters.makes.push(vMake);
        if (!activeFilters.engines.includes(activeVehicle.engine)) activeFilters.engines.push(activeVehicle.engine);
        activeFilters.year = activeVehicle.year;

        const makeCbId = `filter-make-${vMake.replace(/[\s\/&.]+/g, '-')}`;
        const makeCb = document.getElementById(makeCbId);
        if (makeCb) makeCb.checked = true;

        document.querySelectorAll('input[data-type="engine"]').forEach(cb => {
            if (enginesMatch(activeVehicle.engine, cb.value)) {
                cb.checked = true;
            }
        });

        const yrInput = document.getElementById('filter-year');
        if (yrInput) yrInput.value = activeVehicle.year;
    }

    // 4. Pre-check from URL query params
    if (urlMake && !activeFilters.makes.includes(urlMake)) {
        activeFilters.makes.push(urlMake);
        const cb = document.getElementById(`filter-make-${urlMake.replace(/[\s\/&.]+/g, '-')}`);
        if (cb) cb.checked = true;
    }
    if (urlCategory) {
        const catMap = {
            'EGR': ['EGR Upgrades'],
            'CCV': ['CCV Upgrades'],
            'Exhaust': ['Exhaust Systems'],
            'Tuning': ['Tuning & Electronics'],
            'Accessories': ['Bumpers & Armor', 'Accessories']
        };
        const mappedCats = catMap[urlCategory] || [urlCategory];
        mappedCats.forEach(mapped => {
            if (!activeFilters.categories.includes(mapped)) {
                activeFilters.categories.push(mapped);
                const cb = document.getElementById(`filter-category-${mapped.replace(/[\s\/&.]+/g, '-')}`);
                if (cb) cb.checked = true;
            }
        });
    }
    if (urlBrand && !activeFilters.brands.includes(urlBrand)) {
        activeFilters.brands.push(urlBrand);
        const cb = document.getElementById(`filter-brand-${urlBrand.replace(/[\s\/&.]+/g, '-')}`);
        if (cb) cb.checked = true;
    }

    // 5. Read ?search= URL param (set by global search overlay fallback)
    const urlSearch = params.get('search');
    if (urlSearch && urlSearch.trim()) {
        activeFilters.searchQuery = urlSearch.trim();
        const si = document.getElementById('store-search-input');
        if (si) si.value = urlSearch.trim();
    }

    // 6. Wire up all sidebar checkboxes (dynamically generated)
    document.querySelectorAll('.store-filter').forEach(checkbox => {
        checkbox.addEventListener('change', (e) => {
            const val = e.target.value;
            const type = e.target.dataset.type;

            if (type === 'make') {
                if (e.target.checked) { if (!activeFilters.makes.includes(val)) activeFilters.makes.push(val); }
                else activeFilters.makes = activeFilters.makes.filter(m => m !== val);
            } else if (type === 'category') {
                if (e.target.checked) { if (!activeFilters.categories.includes(val)) activeFilters.categories.push(val); }
                else activeFilters.categories = activeFilters.categories.filter(c => c !== val);
            } else if (type === 'engine') {
                if (e.target.checked) { if (!activeFilters.engines.includes(val)) activeFilters.engines.push(val); }
                else activeFilters.engines = activeFilters.engines.filter(x => x !== val);
            } else if (type === 'brand') {
                if (e.target.checked) { if (!activeFilters.brands.includes(val)) activeFilters.brands.push(val); }
                else activeFilters.brands = activeFilters.brands.filter(b => b !== val);
            }
            renderProducts();
        });
    });

    // 7. Year input
    const yearInput = document.getElementById('filter-year');
    if (yearInput) {
        yearInput.addEventListener('input', (e) => {
            const val = parseInt(e.target.value);
            activeFilters.year = isNaN(val) ? null : val;
            renderProducts();
        });
    }

    // 8. Search input
    const searchInput = document.getElementById('store-search-input');
    const searchBtn = document.getElementById('store-search-btn');
    
    function triggerSearch() {
        if (!searchInput) return;
        activeFilters.searchQuery = searchInput.value.trim();
        renderProducts();
    }

    if (searchBtn) {
        searchBtn.addEventListener('click', triggerSearch);
    }
    
    if (searchInput) {
        searchInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                triggerSearch();
            }
        });
        
        // Live search: update as user types (instant results)
        searchInput.addEventListener('input', (e) => {
            activeFilters.searchQuery = e.target.value.trim();
            renderProducts();
        });
    }

    // 9. Reset button
    const resetBtn = document.getElementById('filter-reset-btn');
    if (resetBtn) {
        resetBtn.addEventListener('click', () => {
            activeFilters = { makes: [], categories: [], engines: [], brands: [], year: null, searchQuery: "", sortBy: 'best' };
            activeVehicle = null;
            sessionStorage.removeItem('lab_active_vehicle');
            renderPackageBanner();
            document.querySelectorAll('.store-filter').forEach(cb => cb.checked = false);
            const yi = document.getElementById('filter-year');
            if (yi) yi.value = '';
            const si = document.getElementById('store-search-input');
            if (si) si.value = '';
            // Also clear the URL search param without reloading
            const newUrl = new URL(window.location.href);
            newUrl.searchParams.delete('search');
            window.history.replaceState({}, '', newUrl.toString());
            renderProducts();
        });
    }

    // 10. Initial render
    window.isInitialRender = true;
    renderProducts();
    window.isInitialRender = false;
}

window.applySort = function(val) {
    activeFilters.sortBy = val;
    renderProducts();
};

window.toggleFilters = function() {
    const sidebar = document.querySelector('aside.w-full.md\\:w-72');
    const toggleText = document.getElementById('toggle-filters-text');
    if (!sidebar) return;

    sidebar.classList.toggle('hidden');
    if (toggleText) {
        if (sidebar.classList.contains('hidden')) {
            toggleText.textContent = 'Show Filters';
        } else {
            toggleText.textContent = 'Hide Filters';
        }
    }
};

window.zoomFollow = function(e, container) {
    const img = container.querySelector('img');
    if (!img) return;
    
    const rect = container.getBoundingClientRect();
    const xPos = ((e.clientX - rect.left) / rect.width) * 100;
    const yPos = ((e.clientY - rect.top) / rect.height) * 100;
    
    img.style.transformOrigin = `${xPos}% ${yPos}%`;
    img.style.transform = 'scale(2.5)';
};

window.zoomReset = function(container) {
    const img = container.querySelector('img');
    if (!img) return;
    
    img.style.transformOrigin = 'center center';
    img.style.transform = 'scale(1)';
};

function renderProducts() {
    const grid = document.getElementById("product-grid");
    if (!grid) return;

    // Update active chips
    updateActiveChips();

    // ── Make-keyword map: if a user types a make/platform keyword,
    //    we must restrict results to only products for that make.
    const MAKE_KEYWORDS = {
        duramax: ['Chevy', 'GMC'],
        lbz: ['Chevy', 'GMC'], lly: ['Chevy', 'GMC'], lmm: ['Chevy', 'GMC'],
        lml: ['Chevy', 'GMC'], l5p: ['Chevy', 'GMC'],
        chevy: ['Chevy'], chevrolet: ['Chevy'], silverado: ['Chevy'],
        gmc: ['GMC'], sierra: ['GMC'],
        cummins: ['Ram'], ram: ['Ram'], dodge: ['Ram'],
        powerstroke: ['Ford'], ford: ['Ford'],
        'f-250': ['Ford'], 'f-350': ['Ford'], 'f250': ['Ford'], 'f350': ['Ford'],
        'super duty': ['Ford'], superduty: ['Ford'],
        ecodiesel: ['Ram', 'Jeep'],
        sprinter: ['Mercedes'],
        nissan: ['Nissan'], titan: ['Nissan'],
    };

    const filtered = window.storeCatalog.filter(p => {
        // Search
        let searchMatch = true;
        if (activeFilters.searchQuery) {
            const query = activeFilters.searchQuery.toLowerCase().trim();
            // Dashes and punctuation on their own (a pasted "6.7L – Polar") say nothing; drop them.
            const queryTokens = query.split(/\s+/).filter(t => /[a-z0-9]/i.test(t));

            // Detect if any query token is a vehicle-make keyword.
            // If so, that token must match the product's MAKE — not just appear anywhere.
            let impliedMakes = [];
            const nonMakeTokens = [];
            for (const token of queryTokens) {
                const makeHits = MAKE_KEYWORDS[token];
                if (makeHits) {
                    impliedMakes = impliedMakes.concat(makeHits);
                } else {
                    nonMakeTokens.push(token);
                }
            }
            // De-duplicate
            impliedMakes = [...new Set(impliedMakes)];

            // If the query contains vehicle-make keywords, the product must match those makes
            let makeKeywordMatch = true;
            if (impliedMakes.length > 0) {
                makeKeywordMatch = p.makes.includes('Universal') ||
                    impliedMakes.some(m => p.makes.includes(m));
            }

            // All non-make tokens must still match somewhere in the product
            const tokenMatch = nonMakeTokens.every(token => {
                return p.name.toLowerCase().includes(token) ||
                       p.description.toLowerCase().includes(token) ||
                       p.category.toLowerCase().includes(token) ||
                       p.brand.toLowerCase().includes(token) ||
                       p.engine.toLowerCase().includes(token) ||
                       p.makes.some(m => m.toLowerCase().includes(token)) ||
                       (p.tags && p.tags.some(t => t.toLowerCase().includes(token)));
            });

            searchMatch = makeKeywordMatch && tokenMatch;
        }

        // Make
        let makeMatch = activeFilters.makes.length === 0 || activeFilters.makes.some(m => p.makes.includes(m));

        // Category
        let catMatch = activeFilters.categories.length === 0 || activeFilters.categories.includes(p.category);

        // Engine
        let engMatch = activeFilters.engines.length === 0 || activeFilters.engines.some(e => enginesMatch(e, p.engine)) || p.engine === "Universal";

        // Brand
        let brandMatch = activeFilters.brands.length === 0 || activeFilters.brands.includes(p.brand);
        
        // If a platform is set in activeFilters but didn't match exactly, try fuzzy matching
        if (!brandMatch && activeFilters.brands.length > 0) {
            const bUpper = p.brand.toUpperCase();
            if (activeFilters.brands.includes("EZ LYNK") && (bUpper.includes("EZ LYNK") || bUpper.includes("EZ-LYNK"))) {
                brandMatch = true;
            }
            if (activeFilters.brands.includes("HP Tuners") && (bUpper.includes("HP TUNER") || bUpper.includes("HPTUNER"))) {
                brandMatch = true;
            }
        }

        // Year
        let yearMatch = !activeFilters.year || (activeFilters.year >= p.years[0] && activeFilters.year <= p.years[1]);
        
        let modelMatch = true;
        
        // STRICT OVERRIDE: If a vehicle is pinned in the session
        if (activeVehicle) {
            // Merch is vehicle-independent and should remain visible from its category.
            if (p.category === "Merch") {
                makeMatch = engMatch = yearMatch = modelMatch = true;
            } else {
                makeMatch = p.makes.includes(activeVehicle.make) || p.makes.includes("Universal");
                if (activeVehicle.make === "GMC" || activeVehicle.make === "Chevy") {
                    makeMatch = makeMatch || p.makes.includes("GMC") || p.makes.includes("Chevy");
                }
                engMatch = enginesMatch(activeVehicle.engine, p.engine);
                yearMatch = activeVehicle.year >= p.years[0] && activeVehicle.year <= p.years[1];
                if (activeVehicle.model) {
                    const pModels = p.models || [];
                    modelMatch = pModels.includes(activeVehicle.model) || pModels.includes("Universal") || pModels.length === 0;

                    if (!modelMatch) {
                        if (activeVehicle.model.includes("Sierra")) {
                            modelMatch = pModels.includes(activeVehicle.model.replace("Sierra", "Silverado"));
                        } else if (activeVehicle.model.includes("Silverado")) {
                            modelMatch = pModels.includes(activeVehicle.model.replace("Silverado", "Sierra"));
                        }
                    }
                }
            }
        }

        // Tuning Portal Exclusion Logic
        if (window.isTuningPortal) {
            const titleLower = p.name.toLowerCase();
            // Exclude oddball non-tuning parts
            if (titleLower.includes('switch') || 
                titleLower.includes('bracket') || 
                titleLower.includes('can bus') || 
                titleLower.includes('def module')) {
                return false;
            }
        }

        return searchMatch && makeMatch && catMatch && engMatch && brandMatch && yearMatch && modelMatch;
    });

    // Sort products
    filtered.sort((a, b) => {
        // ALWAYS put Universal parts last if activeVehicle is set
        if (activeVehicle) {
            const aIsUniversal = a.makes.includes("Universal") || a.engine === "Universal" || (a.models && a.models.includes("Universal"));
            const bIsUniversal = b.makes.includes("Universal") || b.engine === "Universal" || (b.models && b.models.includes("Universal"));
            if (aIsUniversal && !bIsUniversal) return 1;
            if (!aIsUniversal && bIsUniversal) return -1;
        }
        
        const sortBy = activeFilters.sortBy || 'featured';
        
        if (sortBy === 'best') {
            // What people have actually bought, with our picks weighted in so a good part nobody has found yet still surfaces
            const score = (p) => (p.sold || 0) + (p.pick === 'Top pick' ? 6 : p.pick ? 3 : 0);
            return (score(b) - score(a)) || (Number(b.isPopular) - Number(a.isPopular)) || a.name.localeCompare(b.name);
        } else if (sortBy === 'featured') {
            if (a.isPopular && !b.isPopular) return -1;
            if (!a.isPopular && b.isPopular) return 1;
            return 0;
        } else if (sortBy === 'price-low') {
            return a.price - b.price;
        } else if (sortBy === 'price-high') {
            return b.price - a.price;
        } else if (sortBy === 'name-asc') {
            return a.name.localeCompare(b.name);
        } else if (sortBy === 'name-desc') {
            return b.name.localeCompare(a.name);
        }
        
        return 0;
    });

    // Update product count
    const countEl = document.querySelector('[data-product-count]');
    if (countEl) countEl.textContent = `${filtered.length} product${filtered.length !== 1 ? 's' : ''}`;

    if (filtered.length === 0) {
        const garageWarning = activeVehicle 
            ? `<div class="pgrid-note">
                 <p style="margin:0 0 6px"><strong>Garage filter active</strong></p>
                 <p style="margin:0">You are only seeing parts that fit your <strong>${activeVehicle.year} ${activeVehicle.make} ${activeVehicle.engine}</strong>. To search the entire store, clear your garage.</p>
                 <button onclick="document.getElementById('filter-reset-btn').click()" style="margin-top:12px">Clear Garage</button>
               </div>`
            : '';

        grid.innerHTML = `
            <div class="pgrid-empty">
                <svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
                <h3>No products found</h3>
                <p>Try adjusting your filters or search terms.</p>
                <button onclick="document.getElementById('filter-reset-btn').click()">Clear all filters →</button>
                ${garageWarning}
            </div>
        `;
        return;
    }

    grid.innerHTML = filtered.map(p => {
        let productUrl = partPageUrl(p);
        if (activeVehicle) {
            productUrl += `${productUrl.includes('?') ? '&' : '?'}vmake=${encodeURIComponent(activeVehicle.make)}&vengine=${encodeURIComponent(activeVehicle.engine)}&vyear=${activeVehicle.year}&vmodel=${encodeURIComponent(activeVehicle.model)}`;
        }
        // Fitment badge for cards (compact)
        let cardFitment = '';
        if (activeVehicle) {
            const makeMatch = p.makes.includes(activeVehicle.make) || p.makes.includes('Universal');
            const yearOk = activeVehicle.year >= p.years[0] && activeVehicle.year <= p.years[1];
            const engOk = enginesMatch(activeVehicle.engine, p.engine);
            const fits = makeMatch && yearOk && engOk;
            cardFitment = fits
                ? `<span class="fit fit--ok">✓ Fits your truck</span>`
                : `<span class="fit fit--no">✗ May not fit</span>`;
        }
        return `
        <article class="pcard">
            <a href="${productUrl}" class="pcard-img" tabindex="-1" aria-hidden="true">
                ${p.badge ? `<span class="pcard-tag${p.pick ? ' pcard-tag--pick' : (p.badge === 'New' ? ' pcard-tag--new' : '')}">${p.badge}</span>` : ''}
                <img src="${p.image}" alt="" loading="lazy">
            </a>
            <div class="pcard-body">
                <p class="pcard-meta"><span>${p.brand}</span><span>${p.category}</span></p>
                <h2 class="pcard-name"><a href="${productUrl}">${p.name}</a></h2>
                <p class="pcard-fit">${p.makes.filter(m => m !== 'Universal').join(', ') || 'Universal Fit'}${p.engine !== 'Universal' ? ' • ' + p.engine : ''}</p>
                <div class="pcard-foot">
                    <div>
                        ${p.priceVaries
                            ? `<span class="pcard-price" data-price-from-cad="${p.fromPrice}" data-variant-id="${p.fromVariantId}">From $${p.fromPrice.toFixed(2)} CAD</span>`
                            : `<span class="pcard-price" data-price-cad="${p.price}" data-variant-id="${p.variantId || ''}">$${p.price.toFixed(2)} CAD</span>`}
                        ${(() => { const s = window.labSaleFor && window.labSaleFor(p); return s ? `<p class="pcard-sale">${s.text}</p>` : ''; })()}
                        ${(() => {
                            if (p.price >= 50 && p.price <= 30000) {
                                let msg = "";
                                if (p.price < 1000) {
                                    msg = `Pay in 4 interest-free installments of <strong>$${(p.price / 4).toFixed(2)}</strong> with`;
                                } else {
                                    msg = `Pay in monthly installments as low as <strong>$${(p.price / 24).toFixed(2)}/mo</strong> with`;
                                }
                                return `
                                <div class="pcard-affirm">
                                    <span data-affirm-cad-total="${p.price}">${msg}</span>
                                    <img src="/assets/affirm-logo.png" alt="Affirm">
                                </div>`;
                            }
                            return '';
                        })()}
                        ${cardFitment ? `<div>${cardFitment}</div>` : ''}
                    </div>
                    ${p.category === 'Tuning & Electronics' || p.needsChoice
                        ? `<a href="${productUrl}" ${p.needsChoice ? `aria-label="Choose options for ${p.name.replace(/"/g, '&quot;')}"` : 'title="Configure Tune"'} class="pcard-act">
                               <span class="pcard-act-txt">${p.needsChoice ? 'Choose' : 'Configure'}</span>
                               <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"/></svg>
                           </a>`
                        : `<button onclick="addToCart('${p.id}')" class="pcard-act" aria-label="Add ${p.name.replace(/"/g, '&quot;')} to cart">
                               <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/></svg>
                           </button>`
                    }
                </div>
            </div>
        </article>
    `}).join("");

    // Scroll jump removed as requested by user
    
    // Apply currency format to newly rendered prices
    if (window.setCurrency) {
        window.setCurrency(localStorage.getItem('theLab_currency') || 'CAD', true);
    }
}

/* --- PDP LOGIC --- */
function initPDP() {
    const params = new URLSearchParams(window.location.search);
    const container = document.getElementById("pdp-container");
    // A part's own page (/store/parts/<slug>/) names its product on the container
    const id = params.get("id") || container.dataset.productId;
    const vmake = params.get("vmake");
    const vengine = params.get("vengine");
    const vyear = params.get("vyear");
    const vmodel = params.get("vmodel");

    const product = window.storeCatalog.find(p => p.id === id);

    if (!product) {
        // A part's own page already shows the product; keep it when the live catalog is unavailable
        if (container.dataset.productId) return;
        container.innerHTML = `<div class="py-20 text-center text-white text-xl">Product not found. <a href="/store/" class="text-labBlue hover:underline mt-4 block">Return to Store</a></div>`;
        return;
    }

    // Set page title
    document.title = `${product.name} | THE LAB Performance Shop`;

    // The shared product page points search engines at the part's own page, when it has one
    const ownSlug = !container.dataset.productId && window.LAB_PART_PAGES && window.LAB_PART_PAGES[product.id];
    if (ownSlug && !document.querySelector('link[rel="canonical"]')) {
        const canon = document.createElement('link');
        canon.rel = 'canonical';
        canon.href = `https://thelabfsj.ca/store/parts/${ownSlug}/`;
        document.head.appendChild(canon);
    }

    let fitmentBadge = "";
    if (vmake && vengine && vyear) {
        // Normalize GMC to Chevy where compatible
        const normalizedMake = vmake === "GMC" ? "Chevy" : vmake;
        const productMakesNormalized = product.makes.map(m => m === "GMC" ? "Chevy" : m);
        const makeMatch = product.makes.includes("Universal") || productMakesNormalized.includes(normalizedMake);
        
        const parsedYear = parseInt(vyear);
        const yearMatch = parsedYear >= product.years[0] && parsedYear <= product.years[1];
        
        const engMatch = enginesMatch(vengine, product.engine);
        
        let modelMatch = true;
        let inferredModel = vmodel;
        if (!inferredModel) {
            const engLower = vengine.toLowerCase();
            if (vmake === "Ram") {
                if (engLower.includes("ecodiesel")) inferredModel = "Ram 1500";
                else if (engLower.includes("cummins")) inferredModel = "2500";
            } else if (vmake === "Ford") {
                if (engLower.includes("expedition")) inferredModel = "Expedition";
                else if (engLower.includes("3.0l powerstroke") || engLower.includes("3.0l") || engLower.includes("f-150") || engLower.includes("f150")) inferredModel = "F-150";
                else inferredModel = "F-250";
            } else if (vmake === "Chevy") {
                if (engLower.includes("2.8l") || engLower.includes("lwn")) inferredModel = "Colorado";
                else if (engLower.includes("3.0l") || engLower.includes("lm2") || engLower.includes("lz0")) inferredModel = "Silverado 1500";
                else if (engLower.includes("cruze")) inferredModel = "Cruze";
                else if (engLower.includes("equinox")) inferredModel = "Equinox";
                else inferredModel = "Silverado 2500HD";
            } else if (vmake === "GMC") {
                if (engLower.includes("2.8l") || engLower.includes("lwn")) inferredModel = "Canyon";
                else if (engLower.includes("3.0l") || engLower.includes("lm2") || engLower.includes("lz0")) inferredModel = "Sierra 1500";
                else if (engLower.includes("terrain")) inferredModel = "Terrain";
                else inferredModel = "Sierra 2500HD";
            } else if (vmake === "Nissan") {
                inferredModel = "Titan XD";
            }
        }
        
        if (inferredModel && product.models && product.models.length > 0 && !product.models.includes("Universal")) {
            modelMatch = product.models.includes(inferredModel);
        }
        
        const fits = makeMatch && yearMatch && engMatch && modelMatch;
        
        if (fits) {
            fitmentBadge = `<div class="inline-flex items-center gap-2 bg-green-500/10 border border-green-500/20 text-green-500 font-bold uppercase tracking-widest text-xs px-3 py-1.5 rounded-lg mb-4"><svg class="w-4 h-4 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd"/></svg> Guaranteed Fitment for ${vyear} ${vmake} ${vengine}</div>`;
        } else {
            fitmentBadge = `<div class="inline-flex items-center gap-2 bg-red-500/10 border border-red-500/20 text-red-500 font-bold uppercase tracking-widest text-xs px-3 py-1.5 rounded-lg mb-4"><svg class="w-4 h-4 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clip-rule="evenodd"/></svg> Does Not Fit Your ${vyear} ${vmake} ${vengine}</div>`;
        }
    }

    // Shop Pay Installments Logic
    let shopPayMessaging = "";
    if (product.price >= 50 && product.price <= 30000) {
        if (product.price < 1000) {
            shopPayMessaging = `Pay in 4 interest-free installments of <strong>$${(product.price / 4).toFixed(2)}</strong> with`;
        } else {
            shopPayMessaging = `Pay in monthly installments as low as <strong>$${(product.price / 24).toFixed(2)}/mo</strong> with`;
        }
    }

    // Tuning Platform Logic
    const pTitleLower = product.name.toLowerCase();
    const isTransmissionTuning = pTitleLower.includes('transmission tune') || pTitleLower.includes('tcm tune') || (product.variants && product.variants.some(v => v.title && v.title.toLowerCase().includes('transmission tuning')));
    const isTunePackage = pTitleLower.includes('support package') || pTitleLower.includes('tune') || pTitleLower.includes('tuning') || pTitleLower.includes('sotf') || (product.variants && product.variants.some(v => v.title && v.title.toLowerCase().includes('tune')));
    const isCredit = pTitleLower.includes('credit');
    const isHardwareDevice = pTitleLower.includes('autoagent') || pTitleLower.includes('mpvi') || isCredit || pTitleLower.includes('autocal') || pTitleLower.includes('x4') || pTitleLower.includes('bdx') || pTitleLower.includes('commander');
    
    const isEZ = product.vendor?.toUpperCase().includes('EZ LYNK') || pTitleLower.includes('ez lynk');
    const isHP = product.vendor?.toUpperCase().includes('HP TUNER') || pTitleLower.includes('hp tuner');
    const isMM3 = product.vendor?.toUpperCase().includes('MM3') || pTitleLower.includes('mm3');
    const isEFILive = product.vendor?.toUpperCase().includes('EFI LIVE') || pTitleLower.includes('efi live') || pTitleLower.includes('autocal');
    const isSCT = product.vendor?.toUpperCase().includes('SCT') || product.vendor?.toUpperCase().includes('BULLY DOG') || pTitleLower.includes('sct') || pTitleLower.includes('bully dog');
    const isGDP = product.vendor?.toUpperCase().includes('GDP') || pTitleLower.includes('commander');
    
    const showHardwareBlock = product.category === 'Tuning & Electronics' && isTunePackage && !isHardwareDevice && (isEZ || isHP || isMM3 || isEFILive || isSCT || isGDP);
    const isSOTF = pTitleLower.includes('sotf') || (product.variants && product.variants.some(v => v.title && v.title.toLowerCase().includes('sotf')));
    const isCummins2018Plus = (product.makes.includes('Ram') || product.makes.includes('Dodge')) && product.years[1] >= 2018 && pTitleLower.includes('cummins') && product.category === 'Tuning & Electronics';
    // Add-ons are real Shopify products, so the cart charges what the page shows
    const PATCH_HANDLE = '2018-cummins-ez-lynk-autoagent-3-obdii-patch-cable';
    const needsGatewayCable = isCummins2018Plus && !isHardwareDevice && product.handle !== PATCH_HANDLE && !pTitleLower.includes('cable');
    const patchCable = needsGatewayCable && /ez[\s-]?lynk/.test(pTitleLower) ? window.storeCatalog.find(p => p.handle === PATCH_HANDLE) : null;
    const isGridiron = pTitleLower.includes('gridiron') || (product.vendor && product.vendor.toLowerCase().includes('gridiron'));
    
    // Parts sold in several sizes or finishes: one group of buttons per Shopify option (merch keeps its own size picker)
    const showOptions = product.needsChoice && product.category !== 'Merch';
    const optionGroups = showOptions ? [...new Set(product.variants.flatMap(v => v.options.map(o => o.name)))].map(name => ({
        name,
        values: [...new Set(product.variants.flatMap(v => v.options.filter(o => o.name === name).map(o => o.value)))]
    })) : [];
    const escAttr = (t) => String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

    // Hardware IDs for Auto-AddToCart
    const hwEZ_ID = 'gid://shopify/ProductVariant/42912460537950'; // EZ LYNK AutoAgent 3
    const hwHP_ID = 'gid://shopify/ProductVariant/42912449265758'; // Wait, let me just add MPVI4 logic directly if we have the ID, else we just add standard device
    const hwEFI_ID = ''; // placeholder for EFI Live ID if needed later
    // Since we don't have MPVI4 ID, we will just add the base product, or we can fetch it dynamically from storeCatalog later.
    container.innerHTML = `
        <div class="max-w-6xl mx-auto py-8 lg:py-12 px-6">
            <!-- Phone title: the desktop title sits in the right column, so phones need their own above the photos -->
            <div class="lg:hidden mb-6">
                <div class="text-xs font-mono text-labBlue uppercase tracking-widest mb-3">${product.makes.filter(m => m !== 'Universal').join(", ") || 'Universal Fit'} &bull; ${product.category}</div>
                <h1 class="text-3xl font-heading font-extrabold text-white leading-tight">${product.name}</h1>
            </div>
            <!-- Top Config Section -->
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 mb-16">
                <!-- Left: Image Gallery -->
                <div class="lg:sticky lg:top-24 flex flex-col gap-4">
                    <div class="bg-[#111115] border border-edge rounded-2xl overflow-hidden flex items-center justify-center relative group" style="aspect-ratio:1; cursor: crosshair;" onmousemove="window.zoomFollow(event, this)" onmouseleave="window.zoomReset(this)">
                        <img id="pdp-main-image" src="${product.image}" alt="${product.name}" class="w-full h-full object-cover transition-transform duration-200 pointer-events-none">
                        
                        <!-- Left Arrow -->
                        ${product.images && product.images.length > 1 ? `
                        <button id="pdp-gallery-prev" class="absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/60 hover:bg-black/90 text-white flex items-center justify-center transition-all duration-200 z-10 opacity-0 group-hover:opacity-100 focus:opacity-100 focus:outline-none focus:ring-2 focus:ring-labBlue" title="Previous image">
                            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M15 19l-7-7 7-7"/></svg>
                        </button>
                        ` : ''}
                        
                        <!-- Right Arrow -->
                        ${product.images && product.images.length > 1 ? `
                        <button id="pdp-gallery-next" class="absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/60 hover:bg-black/90 text-white flex items-center justify-center transition-all duration-200 z-10 opacity-0 group-hover:opacity-100 focus:opacity-100 focus:outline-none focus:ring-2 focus:ring-labBlue" title="Next image">
                            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M9 5l7 7-7 7"/></svg>
                        </button>
                        ` : ''}
                    </div>
                    ${product.images && product.images.length > 1 ? `
                    <div id="pdp-gallery-container" class="flex gap-3 pb-2 overflow-x-hidden relative" style="mask-image: linear-gradient(to right, transparent 0%, black 10%, black 90%, transparent 100%); -webkit-mask-image: linear-gradient(to right, transparent 0%, black 10%, black 90%, transparent 100%);">
                        <div id="pdp-gallery-track" class="flex gap-3 transition-transform duration-500 ease-out" style="transform: translateX(0px);">
                            ${product.images.map((img, idx) => `
                                <button type="button" aria-label="Show photo ${idx + 1} of ${product.images.length}" class="pdp-gallery-thumb flex-shrink-0 w-20 h-20 rounded-xl overflow-hidden border-2 transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-labBlue" 
                                    data-img-src="${img}"
                                    data-img-index="${idx}"
                                    style="border-color: ${idx === 0 ? '#2A64F5' : '#1E1E28'};">
                                    <img src="${img}" alt="" class="w-full h-full object-cover" loading="lazy">
                                </button>
                            `).join('')}
                        </div>
                    </div>
                    ` : ''}
                </div>
                
                <!-- Right: Config & Cart -->
                <div class="flex flex-col justify-start">
                    <!-- Title (desktop) plus the legal notice and fitment badge, which must show on phones too -->
                    <div>
                        <div class="hidden lg:block text-xs font-mono text-labBlue uppercase tracking-widest mb-4">${product.makes.filter(m => m !== 'Universal').join(", ") || 'Universal Fit'} &bull; ${product.category}</div>
                        <h1 class="hidden lg:block text-3xl md:text-4xl font-heading font-extrabold text-white leading-tight mb-4">${product.name}</h1>
                        
                        ${pTitleLower.includes('tune') || pTitleLower.includes('tuning') || pTitleLower.includes('delete') || pTitleLower.includes('off-road') || pTitleLower.includes('race') || pTitleLower.includes('sotf') || pTitleLower.includes('package') || pTitleLower.includes('ez lynk') || pTitleLower.includes('hp tuners') || pTitleLower.includes('efi live') || pTitleLower.includes('mm3') ? `
                        <div class="mb-6 flex items-start gap-2 border-l-4 border-red-600 pl-3 py-1 bg-red-900/10">
                            <svg class="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/></svg>
                            <p class="text-xs text-zinc-400 font-bold uppercase tracking-widest leading-relaxed">
                                <strong class="text-red-500">Legal Disclaimer:</strong> Intended for Off-Road / Competition Racing Use Only. Not legal for use on public highways or street-registered vehicles.
                            </p>
                        </div>
                        ` : ''}
                        ${fitmentBadge}
                        ${product.pick ? `<p class="pdp-pick"><b>${product.pick}.</b> ${product.pickWhy}</p>` : ''}
                    </div>
                    <div class="mb-6 lg:mb-8">
                        ${showOptions && product.priceVaries
                            ? `<p class="text-2xl font-extrabold text-white" data-price-from-cad="${product.fromPrice}" data-variant-id="${product.fromVariantId}">From $${product.fromPrice.toFixed(2)} CAD</p>`
                            : `<p class="text-2xl font-extrabold text-white" data-price-cad="${product.price}" data-variant-id="${product.variantId || ''}">$${product.price.toFixed(2)} CAD</p>`}
                        ${(() => { const s = window.labSaleFor && window.labSaleFor(product); return s ? `<p class="pdp-sale">${s.text}. No code needed.</p>` : ''; })()}
                        <div id="pdp-affirm-container" class="flex items-center gap-2 mt-3 text-[13px] text-zinc-300 bg-[#1a1a24] border border-edge rounded-lg py-2 px-3 inline-flex ${product.price >= 50 && product.price <= 30000 ? '' : 'hidden'}">
                            <span data-affirm-cad-total="${showOptions ? product.fromPrice : product.price}">${shopPayMessaging || 'Calculating...'}</span>
                            <img src="/assets/affirm-logo.png" alt="Affirm" class="h-4 w-auto object-contain flex-shrink-0">
                        </div>
                    </div>

                    ${product.category === 'Merch' && product.variants && product.variants.filter(v => v.title && v.title !== 'Default Title').length > 0 ? `
                    <div class="bg-[#000000] border border-[#1E1E28] rounded-xl p-4 mb-6" id="pdp-size-wrap">
                        <label class="block text-xs font-bold text-zinc-400 uppercase tracking-widest mb-3">
                            Select size <span class="text-red-500 ml-1" aria-label="required">*</span>
                        </label>
                        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2" role="group" aria-label="Select size">
                            ${product.variants.filter(v => v.available !== false).map(variant => `
                            <button type="button"
                                class="pdp-size-card min-h-[48px] rounded-lg border border-[#1E1E28] text-sm font-bold text-white transition-all hover:border-white hover:bg-white/10 focus:outline-none focus:ring-2 focus:ring-white"
                                data-variant-id="${variant.id}"
                                data-variant-price="${variant.price}"
                                data-variant-title="${variant.title.replace(/"/g, '&quot;')}"
                                aria-pressed="false"
                                >
                                ${variant.title}
                            </button>
                            `).join('')}
                        </div>
                        <p id="pdp-size-error" class="text-red-500 text-xs font-bold uppercase tracking-wider mt-3 hidden" role="alert">
                            Please select a size before adding to cart.
                        </p>
                    </div>
                    ` : ''}

                    ${showOptions ? `
                    <div class="bg-[#000000] border border-[#1E1E28] rounded-xl p-4 mb-6 pdp-opts" id="pdp-options-wrap">
                        ${optionGroups.map((g, gi) => `
                        <div class="pdp-opt-group" role="group" aria-labelledby="pdp-opt-${gi}">
                            <p id="pdp-opt-${gi}" class="block text-xs font-bold text-zinc-400 uppercase tracking-widest mb-3">
                                ${escAttr(g.name)} <span class="text-red-500 ml-1" aria-label="required">*</span>
                            </p>
                            <div class="grid grid-cols-2 gap-2">
                                ${g.values.map(value => `
                                <button type="button"
                                    class="pdp-size-card pdp-opt-card min-h-[48px] rounded-lg border border-[#1E1E28] text-sm font-bold text-white transition-all hover:border-white hover:bg-white/10 focus:outline-none focus:ring-2 focus:ring-white"
                                    data-option="${escAttr(g.name)}"
                                    data-value="${escAttr(value)}"
                                    aria-pressed="false"
                                    ${product.variants.some(v => v.available !== false && v.options.some(o => o.name === g.name && o.value === value)) ? '' : 'disabled'}
                                    >${escAttr(value)}</button>
                                `).join('')}
                            </div>
                        </div>
                        `).join('')}
                        <p id="pdp-options-error" class="text-red-500 text-xs font-bold uppercase tracking-wider mt-3 hidden" role="alert"></p>
                    </div>
                    ` : ''}

                    ${product.category === 'Tuning & Electronics' ? `
                    <!-- ═══════════════════════════════════════════════════════ -->
                    <!-- MANDATE 2: OLED VARIANT INPUT LOGIC                     -->
                    <!-- ═══════════════════════════════════════════════════════ -->
                    <div class="space-y-5 mb-6">

                        <!-- 2.0 POWER / TUNE LEVEL SELECTOR (Shopify Variants) -->
                        ${product.variants && product.variants.filter(v => v.title && v.title !== 'Default Title').length > 0 ? `
                        <div class="bg-[#000000] border border-[#1E1E28] rounded-xl p-4" id="pdp-tune-level-wrap">
                            <label class="block text-xs font-bold text-zinc-400 uppercase tracking-widest mb-3">
                                Power Level
                                <span class="text-red-500 ml-1" aria-label="required">*</span>
                            </label>
                            <div class="space-y-2" role="group" aria-label="Select tune power level">
                                ${product.variants.filter(v => v.available !== false).map((variant, i) => `
                                <button type="button"
                                    class="pdp-tune-card w-full flex items-center justify-between gap-4 p-4 rounded-lg border border-[#1E1E28] text-left transition-all duration-200 hover:border-labBlue/50 hover:bg-labBlue/5 focus:outline-none focus:ring-2 focus:ring-labBlue min-h-[56px]"
                                    data-variant-id="${variant.id}"
                                    data-variant-price="${variant.price}"
                                    data-variant-title="${variant.title.replace(/"/g, '&quot;')}"
                                    aria-pressed="false"
                                    >
                                    <div class="flex items-center gap-3">
                                        <div class="w-5 h-5 rounded-full border-2 border-[#1E1E28] bg-[#000000] flex items-center justify-center flex-shrink-0 tune-radio-indicator">
                                            <div class="w-2.5 h-2.5 rounded-full bg-white opacity-0 tune-radio-dot transition-opacity"></div>
                                        </div>
                                        <div>
                                            <p class="text-sm font-bold text-white leading-tight">${variant.title}</p>
                                        </div>
                                    </div>
                                    <span class="text-labBlue font-extrabold text-sm font-mono flex-shrink-0" data-price-cad="${variant.price}" data-variant-id="${variant.id || ''}">$${parseFloat(variant.price).toFixed(2)} CAD</span>
                                </button>
                                `).join('')}
                            </div>
                            <p id="pdp-tune-level-error" class="text-red-500 text-xs font-bold uppercase tracking-wider mt-2 hidden" role="alert">
                                ✕ Please select a power level before adding to cart.
                            </p>
                        </div>
                        ` : ''}

                        ${isTransmissionTuning ? `
                        <div class="bg-[#000000] border border-[#1E1E28] rounded-xl p-4" id="pdp-transmission-wrap">
                            <label for="pdp-transmission" class="block text-xs font-bold text-zinc-400 uppercase tracking-widest mb-3">
                                Transmission Strategy
                            </label>
                            <div class="relative">
                                <select id="pdp-transmission"
                                    aria-label="Select transmission strategy"
                                    class="w-full appearance-none bg-[#000000] border border-[#1E1E28] text-white rounded-lg p-4 pr-10 text-sm font-semibold min-h-[48px] outline-none cursor-pointer transition-all duration-200"
                                    style="box-shadow:none;"
                                    onfocus="this.style.borderColor='#2A64F5';this.style.boxShadow='0 0 0 2px rgba(42,100,245,0.2), 0 0 16px rgba(42,100,245,0.12)'"
                                    onblur="this.style.borderColor='#1E1E28';this.style.boxShadow='none'">
                                    <option value="">Select Shift Strategy</option>
                                    <option value="Standard">Standard Shift Points - Factory Timing</option>
                                    <option value="Raised">Raised Shift Points - Performance Oriented</option>
                                    <option value="High">High Shift Points - Maximum Power Band</option>
                                </select>
                                <div class="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-zinc-500">
                                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/></svg>
                                </div>
                            </div>
                            <p class="text-xs text-zinc-400 mt-2 uppercase tracking-wider">Determines when your transmission changes gears under load.</p>
                        </div>
                        ` : ''}

                        <!-- 2B. HARDWARE REQUIREMENT RADIO BUTTONS -->
                        ${showHardwareBlock ? `
                        <div class="bg-[#000000] border border-[#1E1E28] rounded-xl p-4" id="pdp-hardware-wrap" data-hw-ez="${hwEZ_ID}" data-hw-hp="${hwHP_ID}" data-hw-efi="${hwEFI_ID}" data-is-hp="${isHP}" data-is-ez="${isEZ}" data-is-efi="${isEFILive}">
                            <fieldset>
                                <legend class="block text-xs font-bold text-zinc-400 uppercase tracking-widest mb-3">Hardware Requirement</legend>
                                <div class="space-y-3">

                                    <!-- Option 1: Need the Device -->
                                    <label for="hw-need" class="flex items-start gap-4 p-4 rounded-lg border border-[#1E1E28] cursor-pointer transition-all duration-200 hover:border-[#2A64F5]/50 hover:bg-labBlue/5 group"
                                        id="hw-need-label">
                                        <div class="relative flex-shrink-0 mt-0.5">
                                            <input type="radio" id="hw-need" name="pdp-hardware" value="need_device"
                                                class="sr-only peer" aria-describedby="hw-need-desc">
                                            <div class="w-5 h-5 rounded-full border-2 border-[#1E1E28] bg-[#000000] flex items-center justify-center transition-all peer-checked:border-white group-hover:border-zinc-500"
                                                id="hw-need-indicator">
                                                <div class="w-2.5 h-2.5 rounded-full bg-white opacity-0 transition-opacity peer-checked:opacity-100" id="hw-need-dot"></div>
                                            </div>
                                        </div>
                                        <div>
                                            <p class="text-sm font-bold text-white mb-0.5">
                                                ${isHP ? 'I need the HP Tuners Interface' : isMM3 ? 'I need the MM3 Display' : isEFILive ? 'I need the EFI Live AutoCal' : isSCT ? 'I need an SCT Device' : isGDP ? 'I need the GDP Commander' : 'I need the EZ LYNK AutoAgent 3'}
                                            </p>
                                            <p class="text-xs text-zinc-400 uppercase tracking-wider" id="hw-need-desc">
                                                ${isHP ? 'Include the MPVI interface with my tune order. Universal Credits are required to flash.' : isMM3 ? 'Include MM3 hardware device with my tune order.' : 'Include hardware device with my tune order.'}
                                            </p>
                                        </div>
                                    </label>

                                    <!-- Option 2: Already Own -->
                                    <label for="hw-own" class="flex items-start gap-4 p-4 rounded-lg border border-[#1E1E28] cursor-pointer transition-all duration-200 hover:border-[#2A64F5]/50 hover:bg-labBlue/5 group"
                                        id="hw-own-label">
                                        <div class="relative flex-shrink-0 mt-0.5">
                                            <input type="radio" id="hw-own" name="pdp-hardware" value="own_device"
                                                class="sr-only peer" aria-describedby="hw-own-desc">
                                            <div class="w-5 h-5 rounded-full border-2 border-[#1E1E28] bg-[#000000] flex items-center justify-center transition-all peer-checked:border-labBlue group-hover:border-zinc-500"
                                                id="hw-own-indicator">
                                                <div class="w-2.5 h-2.5 rounded-full bg-labBlue opacity-0 transition-opacity peer-checked:opacity-100" id="hw-own-dot"></div>
                                            </div>
                                        </div>
                                        <div>
                                            <p class="text-sm font-bold text-white mb-0.5">I already own a device</p>
                                            <p class="text-xs text-zinc-400 uppercase tracking-wider" id="hw-own-desc">Tune files only - I have my own ${isHP ? 'HP Tuners' : isMM3 ? 'MM3' : isEFILive ? 'EFI Live' : isSCT ? 'SCT' : isGDP ? 'GDP' : 'EZ LYNK'} interface.</p>
                                        </div>
                                    </label>

                                </div>
                            </fieldset>
                        </div>
                        ` : ''}

                        <!-- 2C. PRIMARY IDENTIFIER INPUT -->
                        ${isSCT ? `
                        <div class="bg-[#000000] border border-[#1E1E28] rounded-xl p-4 mt-5" id="pdp-sct-wrap">
                            <label class="block text-xs font-bold text-white uppercase tracking-widest mb-1">
                                ECU Strategy Code <span class="text-red-500 ml-1">*</span>
                            </label>
                            <input type="text" id="pdp-sct-ecu" placeholder="e.g. VXA1234" class="w-full bg-[#000000] border border-[#1E1E28] rounded-lg p-3 text-white font-mono uppercase text-sm mb-3" aria-required="true">
                            
                            <label class="block text-xs font-bold text-white uppercase tracking-widest mb-1">
                                TCU Strategy Code <span class="text-zinc-500 ml-1 font-normal lowercase">(Optional)</span>
                            </label>
                            <input type="text" id="pdp-sct-tcu" placeholder="If applicable" class="w-full bg-[#000000] border border-[#1E1E28] rounded-lg p-3 text-white font-mono uppercase text-sm">
                        </div>
                        ` : isGDP && !isCredit ? `
                        <div class="bg-[#000000] border border-[#1E1E28] rounded-xl p-4 mt-5" id="pdp-gdp-wrap">
                            <label class="block text-xs font-bold text-white uppercase tracking-widest mb-1">
                                ECU Serial Number <span class="text-red-500 ml-1">*</span>
                            </label>
                            <input type="text" id="pdp-gdp-ecu" class="w-full bg-[#000000] border border-[#1E1E28] rounded-lg p-3 text-white font-mono uppercase text-sm mb-3" aria-required="true">
                            
                            <label class="block text-xs font-bold text-white uppercase tracking-widest mb-1">
                                TCU Serial Number <span class="text-zinc-500 ml-1 font-normal lowercase">(Must start with '59')</span>
                            </label>
                            <input type="text" id="pdp-gdp-tcu" placeholder="59..." class="w-full bg-[#000000] border border-[#1E1E28] rounded-lg p-3 text-white font-mono uppercase text-sm">
                        </div>
                        ` : (isEZ || isMM3 || isTunePackage) ? `
                        <div class="bg-[#000000] border border-[#1E1E28] rounded-xl p-4 relative overflow-hidden mt-5" id="pdp-vin-wrap">
                            <div class="absolute top-0 left-0 w-1 h-full bg-labBlue rounded-l-xl"></div>
                            <label for="pdp-vin-input" class="block text-xs font-bold text-white uppercase tracking-widest mb-1 pl-2">
                                Vehicle Identification Number (VIN)
                                <span class="text-red-500 ml-1" aria-label="required">*</span>
                            </label>
                            <p class="text-xs text-zinc-400 mb-3 pl-2 uppercase tracking-wider">A 17-digit VIN is strictly required to configure this tuning product.</p>
                            <input
                                type="text"
                                id="pdp-vin-input"
                                maxlength="17"
                                minlength="17"
                                placeholder="ENTER 17-DIGIT VIN"
                                autocomplete="off"
                                autocapitalize="characters"
                                spellcheck="false"
                                aria-required="true"
                                class="w-full bg-[#000000] border border-[#1E1E28] rounded-lg p-4 text-white outline-none font-mono uppercase text-sm tracking-widest min-h-[48px] transition-all duration-200"
                                style="letter-spacing:0.15em;"
                                oninput="this.value=this.value.toUpperCase().replace(/[^A-HJ-NPR-Z0-9]/g,'');">
                        </div>
                        ` : ''}

                        <!-- 2D. SECONDARY AUTHENTICATION / SERIALS -->
                        ${isEFILive ? `
                        <div class="bg-[#000000] border border-[#1E1E28] rounded-xl p-4 mt-5" id="pdp-efi-wrap">
                            <label class="block text-xs font-bold text-white uppercase tracking-widest mb-1">
                                Device Serial Number <span class="text-red-500 ml-1">*</span>
                            </label>
                            <input type="text" id="pdp-efi-serial" class="w-full bg-[#000000] border border-[#1E1E28] rounded-lg p-3 text-white font-mono uppercase text-sm mb-3" aria-required="true">
                            
                            <label class="block text-xs font-bold text-white uppercase tracking-widest mb-1">
                                Authentication Code (20 Chars) <span class="text-red-500 ml-1">*</span>
                            </label>
                            <input type="text" id="pdp-efi-auth" maxlength="20" placeholder="e.g. ABC123DEF456GHI789JK" class="w-full bg-[#000000] border border-[#1E1E28] rounded-lg p-3 text-white font-mono uppercase text-sm" aria-required="true">
                        </div>
                        ` : isCredit ? `
                        <div class="bg-[#000000] border border-[#1E1E28] rounded-xl p-4 mt-5" id="pdp-credit-wrap">
                            <label class="block text-xs font-bold text-white uppercase tracking-widest mb-1">
                                Device Serial Number <span class="text-red-500 ml-1">*</span>
                            </label>
                            <input type="text" id="pdp-credit-serial" class="w-full bg-[#000000] border border-[#1E1E28] rounded-lg p-3 text-white font-mono uppercase text-sm mb-3" aria-required="true">
                        </div>
                        ` : `
                        <div class="bg-[#000000] border border-[#1E1E28] rounded-xl p-4 relative overflow-hidden hidden mt-5" id="pdp-serial-wrap">
                            <label for="pdp-serial-input" class="block text-xs font-bold text-white uppercase tracking-widest mb-1">
                                Device Serial Number
                                <span class="text-zinc-500 ml-1 font-normal lowercase tracking-normal">(Optional)</span>
                            </label>
                            <p class="text-xs text-zinc-400 mb-3 uppercase tracking-wider">Link this tune to your existing hardware device.</p>
                            <input type="text" id="pdp-serial-input" placeholder="e.g. 1234567890" class="w-full bg-[#000000] border border-[#1E1E28] rounded-lg p-3 text-white font-mono uppercase text-sm transition-all duration-200">
                        </div>
                        `}

                        <!-- 2E. VEHICLE MODIFICATIONS / TIRE SIZE -->
                        ${isMM3 ? `
                        <div class="bg-[#000000] border border-[#1E1E28] rounded-xl p-4 mt-5" id="pdp-mm3-mods-wrap">
                            <label class="block text-xs font-bold text-white uppercase tracking-widest mb-1">Tire Size <span class="text-red-500 ml-1">*</span></label>
                            <input type="text" id="pdp-mm3-tire" placeholder="e.g. 35x12.50R20" class="w-full bg-[#000000] border border-[#1E1E28] rounded-lg p-3 text-white font-mono uppercase text-sm mb-3" aria-required="true">
                            
                            <label class="block text-xs font-bold text-white uppercase tracking-widest mb-1">STOCK.MM3 File Upload <span class="text-red-500 ml-1">*</span></label>
                            <input type="file" id="pdp-mm3-file" accept=".mm3" class="w-full bg-[#000000] border border-[#1E1E28] rounded-lg p-3 text-zinc-400 text-sm mb-3" aria-required="true">
                            <p class="text-xs text-zinc-400 mb-3 uppercase tracking-wider">Note: You will receive email instructions on how to submit your STOCK.MM3 file after purchase.</p>
                            
                            <label class="block text-xs font-bold text-white uppercase tracking-widest mb-1">Vehicle Modifications</label>
                            <textarea id="pdp-mods-input" rows="2" placeholder="Injectors, Turbo..." class="w-full bg-[#000000] border border-[#1E1E28] rounded-lg p-3 text-white font-body text-sm resize-y"></textarea>
                        </div>
                        ` : isEZ || isTunePackage ? `
                        <div class="bg-[#000000] border border-[#1E1E28] rounded-xl p-4 mt-5" id="pdp-mods-wrap">
                            <label for="pdp-mods-input" class="block text-xs font-bold text-white uppercase tracking-widest mb-1">
                                Vehicle Modifications
                            </label>
                            <p class="text-xs text-zinc-400 mb-3 uppercase tracking-wider">List all performance modifications (e.g., Injectors, Turbo, Exhaust) so our tuners can build your file accurately.</p>
                            <textarea id="pdp-mods-input" rows="3" placeholder="Stock Turbo, 100% over Injectors, etc..." class="w-full bg-[#000000] border border-[#1E1E28] rounded-lg p-3 text-white font-body text-sm resize-y"></textarea>
                        </div>
                        ` : ''}

                        <!-- 2F. TRANSMISSION TUNING: SHIFT POINTS -->
                        ${isTransmissionTuning ? `
                        <div class="bg-[#000000] border border-[#1E1E28] rounded-xl p-4 mt-5" id="pdp-tcm-feel-wrap">
                            <label class="block text-xs font-bold text-white uppercase tracking-widest mb-1">
                                Shift Points / Desired Feel <span class="text-red-500 ml-1">*</span>
                            </label>
                            <select id="pdp-tcm-feel" class="w-full bg-[#000000] border border-[#1E1E28] rounded-lg p-3 text-white font-mono uppercase text-sm mb-1 appearance-none" style="background-image: url('data:image/svg+xml;charset=US-ASCII,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22292.4%22%20height%3D%22292.4%22%3E%3Cpath%20fill%3D%22%23ffffff%22%20d%3D%22M287%2069.4a17.6%2017.6%200%200%200-13-5.4H18.4c-5%200-9.3%201.8-12.9%205.4A17.6%2017.6%200%200%200%200%2082.2c0%205%201.8%209.3%205.4%2012.9l128%20127.9c3.6%203.6%207.8%205.4%2012.8%205.4s9.2-1.8%2012.8-5.4L287%2095c3.5-3.5%205.4-7.8%205.4-12.8%200-5-1.9-9.2-5.5-12.8z%22%2F%3E%3C%2Fsvg%3E'); background-repeat: no-repeat; background-position: right 1rem center; background-size: .65em auto; cursor:pointer;" aria-required="true">
                                <option value="" disabled selected>Select Desired Feel</option>
                                <option value="Stock Plus (Smooth)">Stock Plus (Smooth & Daily Driven)</option>
                                <option value="Tow / Haul (Firm)">Tow / Haul (Firm Shifts, Holds Gears Longer)</option>
                                <option value="Street / Sport (Aggressive)">Street / Sport (Aggressive & Quick Shifts)</option>
                                <option value="Race / Competition (Max Pressure)">Race / Competition (Max Pressure, Hard Shifts)</option>
                            </select>
                            <p class="text-xs text-zinc-400 mt-2 uppercase tracking-wider">Select the shift strategy that best matches your driving style.</p>
                        </div>
                        ` : ''}


                    </div>
                    <!-- /MANDATE 2 -->

                    <!-- ═══════════════════════════════════════════════════════ -->
                    <!-- MANDATE 3: UNSKIPPABLE COMPLIANCE GATE                  -->
                    <!-- ═══════════════════════════════════════════════════════ -->
                    <div id="pdp-compliance-gate"
                         class="bg-[#0D0D12] border rounded-xl p-4 mb-5"
                         style="border-color:rgba(127,29,29,0.5);"
                         role="group"
                         aria-labelledby="compliance-gate-title">
                        <!-- Header bar -->
                        <div class="flex items-center gap-2 mb-3">
                            <svg class="w-4 h-4 text-red-500 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                                <path fill-rule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clip-rule="evenodd"/>
                            </svg>
                            <p id="compliance-gate-title" class="text-[11px] font-black text-red-500 uppercase tracking-widest">Mandatory Compliance Acknowledgement</p>
                        </div>
                        <!-- Checkbox row -->
                        <label for="pdp-compliance-check" class="flex items-start gap-3 cursor-pointer group">
                            <div class="relative flex-shrink-0 mt-0.5">
                                <input type="checkbox" id="pdp-compliance-check"
                                    aria-required="true"
                                    aria-describedby="compliance-text"
                                    class="sr-only peer">
                                <!-- Custom OLED checkbox -->
                                <div class="w-5 h-5 rounded border-2 transition-all duration-200 flex items-center justify-center"
                                     id="pdp-compliance-box"
                                     style="border-color:rgba(239,68,68,0.6); background:#000000;">
                                    <svg id="pdp-compliance-check-icon" class="w-3 h-3 text-white hidden" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                                        <path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd"/>
                                    </svg>
                                </div>
                            </div>
                            <p id="compliance-text" class="text-xs text-zinc-400 leading-relaxed group-hover:text-zinc-300 transition-colors">
                                <strong class="text-white">MANDATORY COMPLIANCE:</strong> By checking this box, I confirm this product is for
                                <strong class="text-red-400">Off-Road and Sanctioned Racing Use Only</strong>, and is not legal for use on
                                pollution-controlled vehicles. I release <strong class="text-white">THE LAB</strong> from any liability regarding
                                Clean Air Act compliance.
                            </p>
                        </label>
                    </div>
                    <!-- /MANDATE 3 -->

                    ` : ''}

                    <!-- ═══════════════════════════════════════════════════════ -->
                    <!-- CROSS-SELLS                                             -->
                    <!-- ═══════════════════════════════════════════════════════ -->
                    ${isSOTF ? `
                    <div class="mb-5 bg-[#111115] border border-[#1E1E28] rounded-xl p-4">
                        <p class="text-sm font-bold text-white mb-0.5">Needs a SOTF switch</p>
                        <p class="text-xs text-zinc-400">Switching power levels on the fly takes a switch made for your truck. <a href="/store/parts/amdp-shift-on-the-fly-switch/" class="text-[#2A64F5] underline">Pick yours here</a>, or call or text <a href="tel:+12502619502" class="text-[#2A64F5] underline">(250) 261-9502</a>.</p>
                    </div>
                    ` : ''}

                    ${patchCable ? `
                    <div class="mb-5 bg-[#111115] border border-[#1E1E28] rounded-xl p-4 flex items-center justify-between hover:border-[#2A64F5]/50 transition-colors">
                        <label for="upsell-sgm" class="flex items-center gap-3 cursor-pointer flex-1">
                            <div class="relative flex-shrink-0">
                                <input type="checkbox" id="upsell-sgm" class="sr-only peer upsell-checkbox" ${product.years[0] >= 2018 ? 'checked' : ''} data-price="${patchCable.price}" data-product-id="${patchCable.id}" data-name="${patchCable.name}">
                                <div class="w-5 h-5 rounded border-2 border-[#1E1E28] bg-[#000000] peer-checked:border-[#2A64F5] peer-checked:bg-[#2A64F5] flex items-center justify-center transition-all">
                                    <svg class="w-3 h-3 text-white opacity-0 peer-checked:opacity-100 transition-opacity" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd"/></svg>
                                </div>
                            </div>
                            <div>
                                <p class="text-sm font-bold text-white mb-0.5">Add the EZ LYNK Patch Cable</p>
                                <p class="text-xs text-zinc-400 uppercase tracking-wider">Needed to flash 2018+ Cummins. Plug and play.</p>
                            </div>
                        </label>
                        <span class="text-sm font-bold text-[#2A64F5]" data-price-cad="${patchCable.price}">+$${Number(patchCable.price).toFixed(2)}</span>
                    </div>
                    ` : needsGatewayCable ? `
                    <div class="mb-5 bg-[#111115] border border-[#1E1E28] rounded-xl p-4">
                        <p class="text-sm font-bold text-white mb-0.5">2018+ Cummins need a Security Gateway cable</p>
                        <p class="text-xs text-zinc-400">The truck won't take the tune without one. Call or text <a href="tel:+12502619502" class="text-[#2A64F5] underline">(250) 261-9502</a> and we'll match the right cable to your tune.</p>
                    </div>
                    ` : ''}

                    ${isGridiron ? `
                    <!-- Gridiron Custom Intake Fields -->
                    <div class="mt-6 mb-4 p-5 bg-[#000000] border border-labBlue/40 rounded-xl shadow-oled-blue relative overflow-hidden" id="pdp-gridiron-wrap">
                        <div class="absolute top-0 right-0 w-32 h-32 bg-labBlue/10 blur-3xl rounded-full mix-blend-screen pointer-events-none"></div>
                        <h3 class="text-sm font-bold text-white mb-4 flex items-center gap-2">
                            <svg class="w-4 h-4 text-labBlue" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                            Vehicle Build Details
                        </h3>
                        <div class="space-y-4">
                            <div>
                                <label class="block text-xs text-zinc-400 uppercase tracking-widest mb-1.5">Year / Make / Model <span class="text-red-500">*</span></label>
                                <input type="text" id="gridiron-yymm" class="w-full bg-[#0D0D12] border border-[#1E1E28] rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-labBlue transition-colors" placeholder="e.g. 2022 Chevrolet Silverado 3500">
                            </div>
                            <div>
                                <label class="block text-xs text-zinc-400 uppercase tracking-widest mb-1.5">VIN <span class="text-red-500">*</span></label>
                                <input type="text" id="gridiron-vin" class="w-full bg-[#0D0D12] border border-[#1E1E28] rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-labBlue transition-colors uppercase" placeholder="17-Digit Vehicle ID">
                            </div>
                            <div>
                                <label for="gridiron-finish" class="block text-xs text-zinc-400 uppercase tracking-widest mb-1.5">Bumper Finish <span class="text-red-500">*</span></label>
                                <div class="relative">
                                    <select id="gridiron-finish"
                                        class="w-full appearance-none bg-[#0D0D12] border border-[#1E1E28] text-white rounded-lg p-3 text-sm font-semibold min-h-[48px] outline-none cursor-pointer transition-all duration-200"
                                        style="box-shadow:none;"
                                        onfocus="this.style.borderColor='#2A64F5';this.style.boxShadow='0 0 0 2px rgba(42,100,245,0.2), 0 0 16px rgba(42,100,245,0.12)'"
                                        onblur="this.style.borderColor='#1E1E28';this.style.boxShadow='none'">
                                        <option value="">Select Finish Type</option>
                                        <option value="Gloss Black">Gloss Black</option>
                                        <option value="Matte Black">Matte Black</option>
                                        <option value="Textured Black">Textured Black</option>
                                        <option value="Powder Coat Black">Powder Coat Black</option>
                                        <option value="Gloss Red">Gloss Red</option>
                                        <option value="Matte Red">Matte Red</option>
                                        <option value="Gloss Silver">Gloss Silver</option>
                                        <option value="Brushed Stainless">Brushed Stainless</option>
                                        <option value="Custom">Custom / Other</option>
                                    </select>
                                    <div class="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-zinc-500">
                                        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/></svg>
                                    </div>
                                </div>
                            </div>
                            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label class="block text-xs text-zinc-400 uppercase tracking-widest mb-1.5">Main Bumper Color</label>
                                    <input type="text" id="gridiron-color-main" class="w-full bg-[#0D0D12] border border-[#1E1E28] rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-labBlue transition-colors" placeholder="e.g. Gloss Black or Paint Code">
                                </div>
                                <div>
                                    <label class="block text-xs text-zinc-400 uppercase tracking-widest mb-1.5">Center Overlay Color</label>
                                    <input type="text" id="gridiron-color-center" class="w-full bg-[#0D0D12] border border-[#1E1E28] rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-labBlue transition-colors" placeholder="Leave blank if standard">
                                </div>
                            </div>
                            <div>
                                <label class="block text-xs text-zinc-400 uppercase tracking-widest mb-1.5">D-Ring Color</label>
                                <input type="text" id="gridiron-color-dring" class="w-full bg-[#0D0D12] border border-[#1E1E28] rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-labBlue transition-colors" placeholder="e.g. Candy Red, Gloss Black">
                            </div>
                            <div>
                                <label class="block text-xs text-zinc-400 uppercase tracking-widest mb-1.5">Additional Notes</label>
                                <textarea id="gridiron-notes" rows="2" class="w-full bg-[#0D0D12] border border-[#1E1E28] rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-labBlue transition-colors" placeholder="Any specific requests or sensors?"></textarea>
                            </div>
                        </div>
                    </div>
                    ` : ''}

                    <!-- Quantity & Add to Cart Row -->
                    <div class="flex flex-col gap-3 mt-4">
                        <label for="pdp-qty-input" class="text-xs text-zinc-400 uppercase tracking-widest">Quantity</label>
                        <div class="flex gap-4 items-center">
                            <div class="flex items-center bg-[#0D0D12] border border-[#1E1E28] rounded-xl h-[56px]">
                                <button id="pdp-qty-minus" type="button" aria-label="Decrease quantity" class="w-12 h-full text-zinc-400 hover:text-white flex items-center justify-center transition-colors focus:outline-none">
                                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 12H4"/></svg>
                                </button>
                                <input type="number" id="pdp-qty-input" aria-label="Quantity" value="1" min="1" class="w-12 h-full bg-transparent text-center text-white font-bold focus:outline-none appearance-none" style="-moz-appearance: textfield;">
                                <button id="pdp-qty-plus" type="button" aria-label="Increase quantity" class="w-12 h-full text-zinc-400 hover:text-white flex items-center justify-center transition-colors focus:outline-none">
                                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/></svg>
                                </button>
                            </div>
                        </div>

                        <!-- Main Add to Cart -->
                        <button id="pdp-add-btn"
                            class="w-full bg-labBlue text-white font-extrabold uppercase tracking-widest py-4 rounded-xl transition-all min-h-[56px] focus:outline-none">
                            Add to Cart
                        </button>

                        <!-- Buy with Shop (Direct Checkout) -->
                        <button id="pdp-buy-shop-btn"
                            class="w-full bg-[#5A31F4] hover:bg-[#4a26cc] text-white font-extrabold py-4 rounded-xl transition-all min-h-[56px] flex items-center justify-center gap-2 focus:outline-none">
                            Buy with <img src="/assets/payment-icons/Shop_Pay_logo.png" alt="Shop Pay" class="h-6">
                        </button>
                        
                        <!-- More Payment Options Link -->
                        <div class="text-center mt-1">
                            <button onclick="handleCheckout()" class="text-[11px] text-zinc-400 underline hover:text-white transition-colors">More payment options</button>
                        </div>
                    </div>

                    <!-- Pickup Information Block -->
                    <div class="pdp-pickup mt-8 flex gap-3 text-sm">
                        <svg class="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg>
                        <div>
                            <p class="text-white font-medium mb-1">Pick up at the shop: <span class="font-bold">10219 95 Ave, Fort St. John</span></p>
                            <p class="text-zinc-400 text-[13px] mb-2">Choose pickup at checkout.</p>
                            <a href="/contact/" class="text-[12px] text-zinc-400 underline hover:text-white transition-colors">View store information</a>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Bottom Info Section -->
            <div class="max-w-3xl">
                <!-- Description Accordion -->
                <div class="border-b border-edge">
                    <button class="pdp-accordion-btn w-full flex items-center justify-between py-6 text-left group" data-target="pdp-desc">
                        <span class="text-lg font-heading font-extrabold text-white uppercase tracking-wider group-hover:text-labBlue transition-colors">Description</span>
                        <svg class="w-5 h-5 text-zinc-500 transform transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/></svg>
                    </button>
                    <div id="pdp-desc" class="pb-6 text-zinc-400 prose prose-invert prose-p:leading-relaxed prose-a:text-labBlue max-w-none">
                        ${product.descriptionHtml || `<p>${product.description}</p>`}
                    </div>
                </div>

                <!-- Fitment Accordion -->
                <div class="border-b border-edge">
                    <button class="pdp-accordion-btn w-full flex items-center justify-between py-6 text-left group" data-target="pdp-fitment">
                        <span class="text-lg font-heading font-extrabold text-white uppercase tracking-wider group-hover:text-labBlue transition-colors">Vehicle Fitment</span>
                        <svg class="w-5 h-5 text-zinc-500 transform transition-transform rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/></svg>
                    </button>
                    <div id="pdp-fitment" class="pb-6 hidden">
                        <div class="mb-4">
                            <input type="text" id="fitment-search" placeholder="Search your vehicle (e.g., 2018 Ford 6.7L)..." class="w-full bg-void border border-edge rounded-lg p-3 text-white text-sm focus:outline-none focus:border-labBlue transition-colors">
                        </div>
                        <ul class="space-y-3 bg-[#111115] p-5 rounded-lg border border-edge" id="fitment-list">
                            ${product.makes.filter(m => m !== 'Universal').length === 0 ? `<li class="text-zinc-400 text-sm">Universal Fitment</li>` : ''}
                            ${product.makes.filter(m => m !== 'Universal').map(make => `
                                <li>
                                    <h4 class="text-white font-bold text-sm uppercase tracking-wider mb-2 border-b border-edge pb-2">${make}</h4>
                                    <ul class="pl-4 space-y-1">
                                        <li class="text-zinc-400 text-sm flex items-center gap-2" data-min-year="${product.years[0]}" data-max-year="${product.years[1]}">
                                            <div class="w-1.5 h-1.5 rounded-full bg-labBlue"></div>
                                            ${product.years[0]} - ${product.years[1] === 2026 ? 'Present' : product.years[1]} ${make} ${product.engine !== 'Universal' ? product.engine : 'All Engines'}
                                        </li>
                                    </ul>
                                </li>
                            `).join('')}
                        </ul>
                    </div>
                </div>

                <!-- Shipping Accordion -->
                <div class="border-b border-edge">
                    <button class="pdp-accordion-btn w-full flex items-center justify-between py-6 text-left group transition-all" data-target="pdp-shipping">
                        <span class="text-lg font-heading font-extrabold text-[#FFFFFF] uppercase tracking-wider group-hover:text-white transition-colors duration-300">Shipping & Returns</span>
                        <svg class="w-5 h-5 text-[#A0A0AB] group-hover:text-white transform transition-transform rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/></svg>
                    </button>
                    <div id="pdp-shipping" class="hidden">
                        <div class="pb-6 font-body text-[#A0A0AB] space-y-6 text-sm leading-relaxed">
                            ${(() => {
                                const t = product.tags || [];
                                const lowerT = t.map(x => x.toLowerCase().trim());
                                // Mirrors the Polar Diesel delivery profiles in Shopify; everything else uses the rate shown at checkout
                                const isPolar = /\bpolar\b/i.test(product.name) && !/light bar/i.test(product.name);
                                const polarKind = !isPolar ? null
                                    : lowerT.includes('shipping: deletepipe') && /delete pipe/i.test(product.name) ? 'delete'
                                    : lowerT.includes('full exhaust') ? 'exhaust'
                                    : lowerT.includes('shipping: standard') ? 'standard'
                                    : null;
                                const isEmissions = lowerT.some(x => ['dpf', 'def', 'egr', 'delete pipe', 'exhaust', 'tune', 'tuner', 'tuning'].some(k => x.includes(k)));
                                const remote = '<p class="italic text-xs">Remote addresses are checked before shipping and may need a freight quote. No PO boxes or APO/FPO addresses.</p>';

                                let html = '<div class="space-y-2"><h4 class="text-[#FFFFFF] font-bold uppercase tracking-widest text-xs mb-3">Shipping Rates</h4>';

                                if (polarKind === 'exhaust' || polarKind === 'delete') {
                                    const ca = polarKind === 'exhaust' ? '$80 CAD per kit' : '$65 CAD per kit';
                                    const us = polarKind === 'exhaust' ? '$111 USD per kit' : '$74 USD per kit';
                                    html += `
                                        <div class="space-y-2">
                                            <p><span class="text-[#FFFFFF] font-bold">Canada:</span> ${ca} <span class="italic text-xs text-[#A0A0AB]">(10+ exhaust pieces ship on a skid free)</span>.</p>
                                            <p><span class="text-[#FFFFFF] font-bold">United States:</span> ${us} <span class="italic text-xs text-[#A0A0AB]">(10+ pieces: $500 USD first skid, $250 USD each additional)</span>.</p>
                                            <p>Ships by standard ground to Canada and the US only. Not included in free shipping over $1000 CAD.</p>
                                            ${remote}
                                        </div>
                                    `;
                                } else if (polarKind === 'standard') {
                                    html += `
                                        <div class="space-y-2">
                                            <p><span class="text-[#FFFFFF] font-bold">Canada:</span> $20 CAD flat rate, free on orders over $1000 CAD (exhaust not included).</p>
                                            <p><span class="text-[#FFFFFF] font-bold">United States:</span> $37 USD flat rate.</p>
                                            <p>Ships by standard ground to Canada and the US only.</p>
                                            ${remote}
                                        </div>
                                    `;
                                } else {
                                    html += `
                                        <div class="space-y-2">
                                            <p>The shipping rate for this item is shown at checkout.</p>
                                            <p><a href="/shipping/" class="text-[#FFFFFF] underline">Shipping &amp; Returns</a> has the full policy.</p>
                                        </div>
                                    `;
                                }

                                html += `</div>
                                    <div class="bg-[#1E1E28] p-4 rounded-lg border border-[#1E1E28]/50 mt-6">
                                        <p class="text-[#FFFFFF] text-xs leading-relaxed">
                                            <span class="font-bold text-[#2A64F5] uppercase tracking-wider block mb-1">International Duties</span>
                                            Shipments outside of Canada may incur <span class="text-[#FFFFFF] font-bold">TARIFFS</span> and <span class="text-[#FFFFFF] font-bold">TAXES</span>. THE LAB does not collect these prior to shipping. All cross-border import duties are strictly the responsibility of the consumer.
                                        </p>
                                    </div>
                                `;
                                
                                if (isEmissions) {
                                    html += `
                                        <div class="pt-4 border-t border-[#1E1E28]">
                                            <p class="italic text-[#A0A0AB] text-[11px] leading-relaxed">
                                                NOTICE: These products are for Off-Road and Sanctioned Racing Use Only. They are not legal for use on pollution-controlled vehicles. The purchaser assumes all legal liability for Clean Air Act compliance. THE LAB does not advise on or authorize the illegal bypass of emissions testing.
                                            </p>
                                        </div>
                                    `;
                                }
                                
                                return html;
                            })()}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;

    // ── MANDATE 2: Power Level selector interactivity ───────────────────────
    let selectedVariant = null;
    
    // Helper to calculate total price
    const updateTotalPrice = () => {
        let basePrice = product.price;
        if (selectedVariant) basePrice = selectedVariant.price;
        
        let hwPrice = 0;
        const hardware = document.querySelector('input[name="pdp-hardware"]:checked');
        if (hardware && hardware.value === 'need_device') {
            const hwWrap = document.getElementById('pdp-hardware-wrap');
            if (hwWrap) {
                const isEZ = hwWrap.dataset.isEz === 'true';
                const isHP = hwWrap.dataset.isHp === 'true';
                let hwProduct = null;
                const searchId = isEZ ? hwWrap.dataset.hwEz : (isHP ? hwWrap.dataset.hwHp : null);
                if (searchId) {
                    hwProduct = window.storeCatalog.find(p => p.variants && p.variants.some(v => v.id === searchId));
                }
                
                // Fallback to name search if variant not found
                if (!hwProduct) {
                    if (isEZ) hwProduct = window.storeCatalog.find(p => p.name.toLowerCase().includes('autoagent') && p.name.toLowerCase().includes('3'));
                    if (isHP) hwProduct = window.storeCatalog.find(p => p.name.toLowerCase().includes('mpvi'));
                }
                
                if (hwProduct) hwPrice = hwProduct.price;
            }
        }
        
        let upsellPrice = 0;
        document.querySelectorAll('.upsell-checkbox:checked').forEach(cb => {
            upsellPrice += parseFloat(cb.dataset.price || 0);
        });
        
        const total = basePrice + hwPrice + upsellPrice;
        
        const priceEl = document.querySelector('#pdp-container .text-2xl.font-extrabold');
        if (priceEl) {
            priceEl.dataset.priceCad = total;
            delete priceEl.dataset.priceFromCad;
            // the US price is looked up by variant: name the chosen one, or none when add-ons are in the total
            priceEl.dataset.variantId = total === basePrice ? ((selectedVariant && selectedVariant.id) || product.variantId || '') : '';
            priceEl.textContent = `$${total.toFixed(2)} CAD`;
            
            const affirmContainer = document.getElementById('pdp-affirm-container');
            const affirmEl = document.querySelector('#pdp-container [data-affirm-cad-total]');
            if (affirmContainer && affirmEl) {
                affirmEl.setAttribute('data-affirm-cad-total', total);
                if (total >= 50 && total <= 30000) {
                    affirmContainer.classList.remove('hidden');
                } else {
                    affirmContainer.classList.add('hidden');
                }
            }

            if (window.setCurrency) {
                window.setCurrency(localStorage.getItem('theLab_currency') || 'CAD', true);
            }
        }
    };
    
    // Listen to upsell checkboxes
    document.querySelectorAll('.upsell-checkbox').forEach(cb => {
        cb.addEventListener('change', updateTotalPrice);
    });
    
    // Listen to hardware radios
    document.querySelectorAll('input[name="pdp-hardware"]').forEach(radio => {
        radio.addEventListener('change', updateTotalPrice);
    });
    // a pre-ticked add-on (the 2018+ Cummins patch cable) counts from the start
    if (document.querySelector('.upsell-checkbox:checked')) updateTotalPrice();

    if (product.category === 'Tuning & Electronics') {
        const tuneCards = document.querySelectorAll('.pdp-tune-card');
        
        tuneCards.forEach(card => {
            card.addEventListener('click', () => {
                // Deselect all
                tuneCards.forEach(c => {
                    c.style.borderColor = '#1E1E28';
                    c.style.backgroundColor = '';
                    c.setAttribute('aria-pressed', 'false');
                    const dot = c.querySelector('.tune-radio-dot');
                    const ring = c.querySelector('.tune-radio-indicator');
                    if (dot) dot.classList.add('opacity-0');
                    if (ring) ring.style.borderColor = '#1E1E28';
                });
                // Select this card
                card.style.borderColor = 'rgba(0,229,255,0.5)';
                card.style.backgroundColor = 'rgba(0,229,255,0.04)';
                card.setAttribute('aria-pressed', 'true');
                const dot = card.querySelector('.tune-radio-dot');
                const ring = card.querySelector('.tune-radio-indicator');
                if (dot) dot.classList.remove('opacity-0');
                if (ring) ring.style.borderColor = '#F2F4F7';

                // Update selected variant state
                selectedVariant = {
                    id:    card.dataset.variantId,
                    price: parseFloat(card.dataset.variantPrice),
                    title: card.dataset.variantTitle
                };

                updateTotalPrice();

                // Clear error
                const lvlErr = document.getElementById('pdp-tune-level-error');
                if (lvlErr) lvlErr.classList.add('hidden');
            });
        });

        // Auto-select first available variant if only one exists
        if (tuneCards.length === 1) tuneCards[0].click();

        // Radio button custom styling (hardware)
        document.querySelectorAll('input[name="pdp-hardware"]').forEach(radio => {
            radio.addEventListener('change', () => {
                // Reset all radio visuals
                document.querySelectorAll('input[name="pdp-hardware"]').forEach(r => {
                    const label = r.closest('label');
                    const indicator = label.querySelector('[id$="-indicator"]');
                    const dot = label.querySelector('[id$="-dot"]');
                    if (indicator) { indicator.style.borderColor = '#1E1E28'; }
                    if (dot) dot.classList.add('opacity-0');
                    if (label) label.style.borderColor = '#1E1E28';
                });
                // Apply active state
                const activeLabel = radio.closest('label');
                const activeDot = activeLabel.querySelector('[id$="-dot"]');
                const activeIndicator = activeLabel.querySelector('[id$="-indicator"]');
                const isNeed = radio.id === 'hw-need';
                const isOwn = radio.id === 'hw-own';
                if (activeIndicator) activeIndicator.style.borderColor = isNeed ? '#F2F4F7' : '#2A64F5';
                if (activeDot) activeDot.classList.remove('opacity-0');
                if (activeLabel) activeLabel.style.borderColor = isNeed ? 'rgba(0,229,255,0.4)' : 'rgba(42,100,245,0.4)';
                
                // Toggle Serial Number input visibility
                const serialWrap = document.getElementById('pdp-serial-wrap');
                if (serialWrap) {
                    if (isOwn) {
                        serialWrap.classList.remove('hidden');
                    } else {
                        serialWrap.classList.add('hidden');
                        const serialInput = document.getElementById('pdp-serial-input');
                        if (serialInput) serialInput.value = '';
                    }
                }

                updateTotalPrice();
            });
        });
    }

    // ── MANDATE 3: Compliance checkbox custom styling ───────────────────────
    const complianceCheck = document.getElementById('pdp-compliance-check');
    const complianceBox   = document.getElementById('pdp-compliance-box');
    const complianceIcon  = document.getElementById('pdp-compliance-check-icon');
    const complianceGate  = document.getElementById('pdp-compliance-gate');

    if (complianceCheck && complianceBox) {
        complianceCheck.addEventListener('change', () => {
            if (complianceCheck.checked) {
                complianceBox.style.backgroundColor = '#2A64F5';
                complianceBox.style.borderColor = '#2A64F5';
                complianceIcon.classList.remove('hidden');
                complianceGate.style.borderColor = 'rgba(42,100,245,0.3)';
            } else {
                complianceBox.style.backgroundColor = '#000000';
                complianceBox.style.borderColor = 'rgba(239,68,68,0.6)';
                complianceIcon.classList.add('hidden');
                complianceGate.style.borderColor = 'rgba(127,29,29,0.5)';
            }
        });
    }

    // ── Quantity & Buy Now Setup ────────────────────────────────────────────
    window.isBuyNowFlow = false;
    const qtyMinus = document.getElementById("pdp-qty-minus");
    const qtyPlus = document.getElementById("pdp-qty-plus");
    const qtyInput = document.getElementById("pdp-qty-input");
    if (qtyMinus && qtyPlus && qtyInput) {
        qtyMinus.addEventListener("click", () => {
            let val = parseInt(qtyInput.value) || 1;
            if (val > 1) qtyInput.value = val - 1;
        });
        qtyPlus.addEventListener("click", () => {
            let val = parseInt(qtyInput.value) || 1;
            qtyInput.value = val + 1;
        });
    }

    const buyShopBtn = document.getElementById('pdp-buy-shop-btn');
    if (buyShopBtn) {
        buyShopBtn.addEventListener('click', () => {
            window.isBuyNowFlow = true;
            document.getElementById('pdp-add-btn').click();
        });
    }

    // ── Add to Cart - full validation gate ──────────────────────────────────
    document.getElementById("pdp-add-btn").addEventListener("click", () => {
        const isTuning = product.category === 'Tuning & Electronics';
        const customAttributes = {};
        let validationFailed = false;

        // Gridiron Form Capture & Validation
        const gridironWrap = document.getElementById("pdp-gridiron-wrap");
        if (gridironWrap) {
            const yymm = document.getElementById("gridiron-yymm");
            const vin = document.getElementById("gridiron-vin");
            const finish = document.getElementById("gridiron-finish");
            
            // Validate required fields (Year/Make/Model and VIN)
            if (!yymm.value.trim()) {
                yymm.classList.add('border-red-500');
                validationFailed = true;
            } else {
                yymm.classList.remove('border-red-500');
                customAttributes["Vehicle"] = yymm.value.trim();
            }

            if (!vin.value.trim() || vin.value.trim().length < 11) {
                vin.classList.add('border-red-500');
                validationFailed = true;
            } else {
                vin.classList.remove('border-red-500');
                customAttributes["VIN"] = vin.value.trim().toUpperCase();
            }

            // Validate finish type
            if (!finish.value) {
                finish.style.borderColor = '#ef4444';
                validationFailed = true;
            } else {
                finish.style.borderColor = '#1E1E28';
                customAttributes["Bumper Finish"] = finish.value;
            }

            if (validationFailed) {
                gridironWrap.scrollIntoView({ behavior: 'smooth', block: 'center' });
            } else {
                // Capture optional fields
                const colorMain = document.getElementById("gridiron-color-main").value.trim();
                const colorCenter = document.getElementById("gridiron-color-center").value.trim();
                const colorDring = document.getElementById("gridiron-color-dring").value.trim();
                const notes = document.getElementById("gridiron-notes").value.trim();

                if (colorMain) customAttributes["Main Bumper Color"] = colorMain;
                if (colorCenter) customAttributes["Center Overlay Color"] = colorCenter;
                if (colorDring) customAttributes["D-Ring Color"] = colorDring;
                if (notes) customAttributes["Notes"] = notes;
            }
        }

        if (isTuning) {
            // - Power Level / Tune Level check (Variants) -
            const tuneCards = document.querySelectorAll('.pdp-tune-card');
            const hasVariants = tuneCards.length > 0;
            const selectedTuneCard = document.querySelector('.pdp-tune-card[aria-pressed="true"]');

            if (hasVariants && !selectedTuneCard) {
                const lvlErr = document.getElementById('pdp-tune-level-error');
                if (lvlErr) lvlErr.classList.remove('hidden');
                const wrap = document.getElementById('pdp-tune-level-wrap');
                if (wrap) {
                    wrap.style.borderColor = 'rgba(239,68,68,0.6)';
                    wrap.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    setTimeout(() => { if (wrap && !selectedTuneCard) wrap.style.borderColor = '#1E1E28'; }, 1500);
                }
                validationFailed = true;
            }

            // Build variantOverride from selected tune card
            const variantOverride = selectedTuneCard ? {
                id:    selectedTuneCard.dataset.variantId,
                price: parseFloat(selectedTuneCard.dataset.variantPrice),
                title: selectedTuneCard.dataset.variantTitle
            } : null;

            // - Compliance gate check (Mandate 3) -
            const compliance = document.getElementById("pdp-compliance-check");
            if (!compliance || !compliance.checked) {
                const gate = document.getElementById('pdp-compliance-gate');
                if (gate) {
                    gate.style.borderColor = 'rgba(239,68,68,0.8)';
                    gate.style.boxShadow = '0 0 0 2px rgba(239,68,68,0.2)';
                    gate.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    // Flash effect
                    setTimeout(() => {
                        if (gate && compliance && !compliance.checked) {
                            gate.style.boxShadow = 'none';
                        }
                    }, 1500);
                }
                validationFailed = true;
            }

            // - VIN check (Mandate 2C) -
            const vinWrap = document.getElementById("pdp-vin-wrap");
            if (vinWrap) {
                const vin = document.getElementById("pdp-vin-input");
                const vinError = document.getElementById("pdp-vin-error");
                const vinVal = vin ? vin.value.trim().toUpperCase() : '';
                if (vinVal.length !== 17) {
                    if (vinError) vinError.classList.remove("hidden");
                    if (vin) { vin.style.borderColor = '#ef4444'; vin.style.boxShadow = '0 0 0 2px rgba(239,68,68,0.2)'; }
                    validationFailed = true;
                } else {
                    if (vinError) vinError.classList.add("hidden");
                    if (vin) { vin.style.borderColor = '#1E1E28'; vin.style.boxShadow = 'none'; }
                    customAttributes["VIN"] = vinVal;
                }
            }

            // - SCT Strategy Codes -
            const sctWrap = document.getElementById("pdp-sct-wrap");
            if (sctWrap) {
                const ecu = document.getElementById("pdp-sct-ecu");
                if (ecu && ecu.value.trim() === "") {
                    ecu.style.borderColor = '#ef4444';
                    validationFailed = true;
                } else if (ecu) {
                    ecu.style.borderColor = '#1E1E28';
                    customAttributes["ECU Strategy Code"] = ecu.value.trim().toUpperCase();
                }
                const tcu = document.getElementById("pdp-sct-tcu");
                if (tcu && tcu.value.trim() !== "") {
                    customAttributes["TCU Strategy Code"] = tcu.value.trim().toUpperCase();
                }
            }

            // - GDP Serial Numbers -
            const gdpWrap = document.getElementById("pdp-gdp-wrap");
            if (gdpWrap) {
                const ecu = document.getElementById("pdp-gdp-ecu");
                if (ecu && ecu.value.trim() === "") {
                    ecu.style.borderColor = '#ef4444';
                    validationFailed = true;
                } else if (ecu) {
                    ecu.style.borderColor = '#1E1E28';
                    customAttributes["ECU Serial Number"] = ecu.value.trim().toUpperCase();
                }
                const tcu = document.getElementById("pdp-gdp-tcu");
                if (tcu && tcu.value.trim() !== "") {
                    customAttributes["TCU Serial Number"] = tcu.value.trim().toUpperCase();
                }
            }

            // - EFI Live Device & Auth -
            const efiWrap = document.getElementById("pdp-efi-wrap");
            if (efiWrap) {
                const serial = document.getElementById("pdp-efi-serial");
                const auth = document.getElementById("pdp-efi-auth");
                if (serial && serial.value.trim() === "") {
                    serial.style.borderColor = '#ef4444';
                    validationFailed = true;
                } else if (serial) {
                    serial.style.borderColor = '#1E1E28';
                    customAttributes["Device Serial Number"] = serial.value.trim().toUpperCase();
                }
                
                if (auth && auth.value.trim().length !== 20) {
                    auth.style.borderColor = '#ef4444';
                    validationFailed = true;
                } else if (auth) {
                    auth.style.borderColor = '#1E1E28';
                    customAttributes["Authentication Code"] = auth.value.trim().toUpperCase();
                }
            }

            // - GDP / HP Tuners Credits Serial -
            const creditWrap = document.getElementById("pdp-credit-wrap");
            if (creditWrap) {
                const serial = document.getElementById("pdp-credit-serial");
                if (serial && serial.value.trim() === "") {
                    serial.style.borderColor = '#ef4444';
                    validationFailed = true;
                } else if (serial) {
                    serial.style.borderColor = '#1E1E28';
                    customAttributes["Device Serial Number"] = serial.value.trim().toUpperCase();
                }
            }

            // - Transmission strategy (Mandate 2A) -
            const transmission = document.getElementById("pdp-transmission");
            if (transmission && transmission.value) {
                customAttributes["Transmission Strategy"] = transmission.options[transmission.selectedIndex].text;
            }

            // - TCM Shift Points / Desired Feel -
            const tcmFeel = document.getElementById("pdp-tcm-feel");
            if (tcmFeel) {
                if (tcmFeel.value === "") {
                    tcmFeel.style.borderColor = '#ef4444';
                    validationFailed = true;
                } else {
                    tcmFeel.style.borderColor = '#1E1E28';
                    customAttributes["Shift Points / Desired Feel"] = tcmFeel.options[tcmFeel.selectedIndex].text;
                }
            }

            // - Hardware requirement (Mandate 2B) -
            const hardware = document.querySelector('input[name="pdp-hardware"]:checked');
            let hwToAdd = null;
            if (hardware) {
                const isNeed = hardware.value === 'need_device';
                if (isNeed) {
                    const hwWrap = document.getElementById('pdp-hardware-wrap');
                    if (hwWrap) {
                        const isEZ = hwWrap.dataset.isEz === 'true';
                        const isHP = hwWrap.dataset.isHp === 'true';
                        
                        const searchId = isEZ ? hwWrap.dataset.hwEz : (isHP ? hwWrap.dataset.hwHp : null);
                        if (searchId) {
                            hwToAdd = window.storeCatalog.find(p => p.variants && p.variants.some(v => v.id === searchId));
                        }
                        
                        if (!hwToAdd) {
                            if (isEZ) hwToAdd = window.storeCatalog.find(p => p.name.toLowerCase().includes('autoagent') && p.name.toLowerCase().includes('3'));
                            if (isHP) hwToAdd = window.storeCatalog.find(p => p.name.toLowerCase().includes('mpvi'));
                        }
                    }
                    customAttributes["Hardware"] = hwWrap.dataset.isHp === 'true' ? 'HP Tuners MPVI Required' : 'EZ LYNK AutoAgent 3 Required';
                } else {
                    customAttributes["Hardware"] = 'Customer Owns Device';
                }
            }

            // - Device Serial Number (Optional, for own device) -
            const serialWrap = document.getElementById("pdp-serial-wrap");
            if (serialWrap && !serialWrap.classList.contains("hidden")) {
                const serialInput = document.getElementById("pdp-serial-input");
                if (serialInput && serialInput.value.trim() !== "") {
                    customAttributes["Device Serial Number"] = serialInput.value.trim().toUpperCase();
                }
            }

            // - Vehicle Modifications -
            const modsWrap = document.getElementById("pdp-mods-wrap");
            if (modsWrap) {
                const modsInput = document.getElementById("pdp-mods-input");
                if (modsInput && modsInput.value.trim() !== "") {
                    customAttributes["Vehicle Modifications"] = modsInput.value.trim();
                } else {
                    customAttributes["Vehicle Modifications"] = "None/Stock";
                }
            }
            
            // - Upsell Checkboxes -
            const checkedUpsells = [];
            document.querySelectorAll('.upsell-checkbox:checked').forEach(cb => {
                checkedUpsells.push(cb.dataset.name);
            });
            if (checkedUpsells.length > 0) {
                customAttributes["Added Upgrades"] = checkedUpsells.join(', ');
            }

            if (validationFailed) return;

            const qtyInput = document.getElementById("pdp-qty-input");
            const qty = qtyInput ? (parseInt(qtyInput.value) || 1) : 1;
            addToCart(product.id, qty, customAttributes, variantOverride);
            document.querySelectorAll('.upsell-checkbox:checked[data-product-id]').forEach(cb => {
                addToCart(cb.dataset.productId, 1, { "Add-On To": product.name });
            });
            
            // Add hardware to cart synchronously and robustly
            try {
                if (hwToAdd && hwToAdd.id) {
                    let hwVariantOverride = null;
                    const hwWrap = document.getElementById('pdp-hardware-wrap');
                    if (hwWrap) {
                        const isEZ = hwWrap.dataset.isEz === 'true';
                        const isHP = hwWrap.dataset.isHp === 'true';
                        const searchId = isEZ ? hwWrap.dataset.hwEz : (isHP ? hwWrap.dataset.hwHp : null);
                        if (searchId && hwToAdd.variants) {
                            const exactVariant = hwToAdd.variants.find(v => v.id === searchId);
                            if (exactVariant) {
                                hwVariantOverride = { id: exactVariant.id, price: exactVariant.price, title: exactVariant.title };
                            }
                        }
                    }
                    if (!hwVariantOverride && hwToAdd.variants && hwToAdd.variants.length > 0) {
                        hwVariantOverride = { id: hwToAdd.variants[0].id, price: hwToAdd.variants[0].price, title: hwToAdd.variants[0].title };
                    }
                    addToCart(hwToAdd.id, 1, { "Add-On To": product.name }, hwVariantOverride);
                } else {
                    if (document.querySelector('input[name="pdp-hardware"]:checked')?.value === 'need_device') {
                        console.error("[THE LAB] hwToAdd is null but device was requested!");
                        alert("Debug Info: The device was checked but hwToAdd is null. ID not found in storeCatalog.");
                    }
                }
            } catch (err) {
                alert("Debug Error in Hardware cart logic: " + err.message);
            }
        } else {
            if (validationFailed) return;
            if (product.category === 'Merch' && product.variants && product.variants.length > 1 && !selectedVariant) {
                const sizeError = document.getElementById('pdp-size-error');
                const sizeWrap = document.getElementById('pdp-size-wrap');
                if (sizeError) sizeError.classList.remove('hidden');
                if (sizeWrap) {
                    sizeWrap.style.borderColor = 'rgba(239,68,68,0.6)';
                    sizeWrap.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
                return;
            }
            if (showOptions && !selectedVariant) {
                showOptionsError();
                return;
            }
            const qtyInput = document.getElementById("pdp-qty-input");
            const qty = qtyInput ? (parseInt(qtyInput.value) || 1) : 1;
            addToCart(product.id, qty, customAttributes, selectedVariant);
        }

        if (window.isBuyNowFlow) {
            window.isBuyNowFlow = false;
            setTimeout(() => { handleCheckout(); }, 100);
        }
    });


    // Size and finish picker for parts
    const optionPicks = {};
    const optionsError = document.getElementById('pdp-options-error');
    const optionsWrap = document.getElementById('pdp-options-wrap');
    function showOptionsError() {
        const missing = optionGroups.filter(g => !optionPicks[g.name]);
        optionsError.textContent = missing.length
            ? 'Please choose: ' + missing.map(g => g.name.split('?')[0]).join(', ')
            : 'That combination is not available. Please pick another.';
        optionsError.classList.remove('hidden');
        optionsWrap.style.borderColor = 'rgba(239,68,68,0.6)';
        optionsWrap.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    function pickOption(card) {
        optionsWrap.querySelectorAll('.pdp-opt-card').forEach(c => {
            if (c.dataset.option === card.dataset.option) c.setAttribute('aria-pressed', String(c === card));
        });
        optionPicks[card.dataset.option] = card.dataset.value;
        optionsError.classList.add('hidden');
        optionsWrap.style.borderColor = '#1E1E28';
        if (optionGroups.some(g => !optionPicks[g.name])) return;
        const match = product.variants.find(v => v.available !== false && v.options.every(o => optionPicks[o.name] === o.value));
        // "No" to an extra says nothing useful in the cart name
        const label = match && (match.options.map(o => o.value).filter(v => v !== 'No').join(' / ') || match.title);
        selectedVariant = match ? { id: match.id, price: match.price, title: label } : null;
        if (match) updateTotalPrice();
        else showOptionsError();
    }
    if (showOptions) {
        optionsWrap.querySelectorAll('.pdp-opt-card').forEach(card => card.addEventListener('click', () => pickOption(card)));
        // nothing to decide when an option has a single value
        optionGroups.filter(g => g.values.length === 1).forEach(g => {
            pickOption([...optionsWrap.querySelectorAll('.pdp-opt-card')].find(c => c.dataset.option === g.name));
        });
    }

    // Merchandise size selector
    if (product.category === 'Merch') {
        const sizeCards = document.querySelectorAll('.pdp-size-card');
        sizeCards.forEach(card => {
            card.addEventListener('click', () => {
                sizeCards.forEach(c => {
                    c.style.borderColor = '#1E1E28';
                    c.style.backgroundColor = '';
                    c.setAttribute('aria-pressed', 'false');
                });

                card.style.borderColor = '#F2F4F7';
                card.style.backgroundColor = 'rgba(0,229,255,0.10)';
                card.setAttribute('aria-pressed', 'true');
                selectedVariant = {
                    id: card.dataset.variantId,
                    price: parseFloat(card.dataset.variantPrice),
                    title: card.dataset.variantTitle
                };
                updateTotalPrice();

                const sizeError = document.getElementById('pdp-size-error');
                const sizeWrap = document.getElementById('pdp-size-wrap');
                if (sizeError) sizeError.classList.add('hidden');
                if (sizeWrap) sizeWrap.style.borderColor = '#1E1E28';
            });
        });
    }

    // Accordion Logic
    document.querySelectorAll('.pdp-accordion-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const targetId = btn.getAttribute('data-target');
            const target = document.getElementById(targetId);
            const icon = btn.querySelector('svg');
            
            if (target.classList.contains('hidden')) {
                target.classList.remove('hidden');
                icon.style.transform = '';
            } else {
                target.classList.add('hidden');
                icon.style.transform = 'rotate(-180deg)';
            }
        });
    });

    // Fitment Search Logic
    const fitmentSearch = document.getElementById('fitment-search');
    if (fitmentSearch) {
        fitmentSearch.addEventListener('input', (e) => {
            const q = e.target.value.toLowerCase().trim();
            const yearMatch = q.match(/\b(19\d{2}|20\d{2})\b/);
            const searchYear = yearMatch ? parseInt(yearMatch[1]) : null;
            const textQuery = q.replace(/\b(19\d{2}|20\d{2})\b/g, '').trim().split(/\s+/);

            document.querySelectorAll('#fitment-list > li').forEach(makeLi => {
                if (makeLi.querySelector('h4')) {
                    let hasVisibleChild = false;
                    makeLi.querySelectorAll('ul > li').forEach(childLi => {
                        const minYear = parseInt(childLi.getAttribute('data-min-year'));
                        const maxYear = parseInt(childLi.getAttribute('data-max-year'));
                        const text = childLi.textContent.toLowerCase();
                        
                        let matchesYear = true;
                        if (searchYear) {
                            matchesYear = searchYear >= minYear && searchYear <= maxYear;
                        }
                        
                        let matchesText = true;
                        if (textQuery.length > 0 && textQuery[0] !== '') {
                            matchesText = textQuery.every(term => text.includes(term));
                        }
                        
                        if (matchesYear && matchesText) {
                            childLi.style.display = 'flex';
                            hasVisibleChild = true;
                        } else {
                            childLi.style.display = 'none';
                        }
                    });
                    makeLi.style.display = hasVisibleChild ? 'block' : 'none';
                } else if (makeLi.textContent.includes('Universal Fitment')) {
                    makeLi.style.display = q === '' ? 'block' : 'none'; 
                }
            });
        });
    }

    // Apply currency format to newly rendered PDP elements
    if (window.setCurrency) {
        window.setCurrency(localStorage.getItem('theLab_currency') || 'CAD', true);
    }

    // ════════════════════════════════════════════════════════════
    // GALLERY CAROUSEL - iPhone-style left-sliding animation
    // ════════════════════════════════════════════════════════════
    const galleryThumbs = document.querySelectorAll('.pdp-gallery-thumb');
    const galleryTrack = document.getElementById('pdp-gallery-track');
    const prevBtn = document.getElementById('pdp-gallery-prev');
    const nextBtn = document.getElementById('pdp-gallery-next');
    
    let currentImageIndex = 0;
    
    // Function to navigate to specific image index
    const navigateToImage = (index) => {
        if (!galleryThumbs.length) return;
        
        // Clamp index between 0 and total images
        currentImageIndex = Math.max(0, Math.min(index, galleryThumbs.length - 1));
        const thumb = galleryThumbs[currentImageIndex];
        
        if (thumb) {
            const imgSrc = thumb.dataset.imgSrc;
            const mainImage = document.getElementById('pdp-main-image');
            
            if (mainImage && imgSrc) {
                // Update main image
                mainImage.src = imgSrc;
                
                // Calculate scroll position to center the clicked thumbnail
                const thumbWidth = 80; // w-20 = 80px
                const gap = 12; // gap-3 = 12px
                const scrollOffset = (thumbWidth + gap) * currentImageIndex;
                
                // Animate gallery track to show selected thumb
                if (galleryTrack) {
                    galleryTrack.style.transform = `translateX(-${scrollOffset}px)`;
                }
                
                // Update border colors
                galleryThumbs.forEach((t, i) => {
                    if (i === currentImageIndex) {
                        t.style.borderColor = '#2A64F5';
                    } else {
                        t.style.borderColor = '#1E1E28';
                    }
                });
            }
        }
    };
    
    if (galleryThumbs.length > 0 && galleryTrack) {
        galleryThumbs.forEach((thumb, index) => {
            thumb.addEventListener('click', () => {
                navigateToImage(index);
            });
        });
        
        // Arrow button navigation
        if (prevBtn) {
            prevBtn.addEventListener('click', (e) => {
                e.preventDefault();
                navigateToImage(currentImageIndex - 1);
            });
        }
        
        if (nextBtn) {
            nextBtn.addEventListener('click', (e) => {
                e.preventDefault();
                navigateToImage(currentImageIndex + 1);
            });
        }
    }
}


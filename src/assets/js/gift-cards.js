// /store/gift-cards/: THE LAB gift card sold through the site's own cart.
// Amounts and prices are read live from Shopify (product handle below), never typed here.
(function () {
    'use strict';
    const HANDLE = 'the-lab-gift-card';
    const IMG = '/assets/promo-gift-card-mockup.jpg';
    let product = null, chosen = null;

    const money = (n) => '<span data-price-cad="' + Number(n).toFixed(2) + '">$' + Number(n).toFixed(0) + ' CAD</span>';

    async function load() {
        const box = document.getElementById('gc-options');
        const add = document.getElementById('gc-add');
        try {
            const data = await shopifyGraphQL('query($h:String!){product(handle:$h){id title variants(first:20){nodes{id title availableForSale price{amount}}}}}', { h: HANDLE });
            product = data && data.product;
        } catch (e) { product = null; }
        const variants = product ? product.variants.nodes.filter((v) => v.availableForSale) : [];
        if (!variants.length) {
            box.innerHTML = '<p class="db-hint">Gift cards could not load. Call or text <a href="tel:+12502619502">(250) 261-9502</a> and we will set one up for you.</p>';
            return;
        }
        box.innerHTML = '';
        variants.forEach((v, i) => {
            const lab = document.createElement('label');
            lab.className = 'gc-opt';
            lab.innerHTML = '<input type="radio" name="gc-amt" value="' + v.id + '"><span>' + money(v.price.amount) + '</span>';
            lab.querySelector('input').addEventListener('change', () => { chosen = v; add.disabled = false; });
            box.append(lab);
            if (i === 3 || (i === variants.length - 1 && !chosen)) { lab.querySelector('input').checked = true; chosen = v; }
        });
        add.disabled = !chosen;
        if (window.setCurrency) try { window.setCurrency(localStorage.getItem('theLab_currency') === 'USD' ? 'USD' : 'CAD', true); } catch (e) { /* ignore */ }
    }

    function addToCart() {
        if (!chosen || typeof cart === 'undefined') return;
        const amount = Math.round(parseFloat(chosen.price.amount));
        const cartItemId = chosen.id + '_default';
        const existing = cart.find((i) => i.cartItemId === cartItemId);
        if (existing) existing.quantity += 1;
        else cart.push({ id: product.id, handle: HANDLE, name: 'THE LAB Gift Card - $' + amount, image: IMG, price: parseFloat(chosen.price.amount), variantId: chosen.id, quantity: 1, customAttributes: {}, cartItemId: cartItemId, category: 'Gift Card' });
        saveCart();
        if (typeof openCart === 'function') openCart();
        document.getElementById('gc-status').textContent = 'Added a $' + amount + ' gift card to your cart.';
        if (window.labTrack) window.labTrack('AddToCart', { content_ids: [String(chosen.id).split('/').pop()], content_name: 'THE LAB Gift Card', content_type: 'product', value: amount, currency: 'CAD' });
    }

    document.addEventListener('DOMContentLoaded', () => {
        document.getElementById('gc-add').addEventListener('click', addToCart);
        load();
    });
})();

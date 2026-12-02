function readList(key) {
    try {
        const value = JSON.parse(localStorage.getItem(key) || "[]");
        return Array.isArray(value) ? value : [];
    } catch {
        return [];
    }
}

function writeList(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
}

function readObject(key) {
    try {
        const value = JSON.parse(localStorage.getItem(key) || "{}");
        return value && typeof value === "object" ? value : {};
    } catch {
        return {};
    }
}

function money(sen) {
    return "RM " + (sen / 100).toFixed(2);
}

function stamp() {
    return new Date().toLocaleString("en-MY", {
        day: "2-digit",
        month: "short",
        hour: "numeric",
        minute: "2-digit"
    });
}

function paintHeaderCart() {
    const badge = document.getElementById("cart-count");
    const cartControl = document.getElementById("paybar");
    if (!badge || !cartControl) return;
    const items = readList("ctfly-cart");
    const quantity = items.reduce(function (sum, item) { return sum + item.qty; }, 0);
    const total = items.reduce(function (sum, item) { return sum + item.price * item.qty; }, 0);
    badge.hidden = quantity === 0;
    badge.textContent = String(quantity);
    cartControl.setAttribute("aria-label", quantity === 0
        ? "Order cart, empty"
        : "Order cart, " + quantity + (quantity === 1 ? " item, " : " items, ") + money(total));
}

paintHeaderCart();

function mountOrderSheet() {
    const cartControl = document.getElementById("paybar");
    if (!cartControl || document.getElementById("order-sheet")) return;

    const sheet = document.createElement("div");
    sheet.className = "order-sheet";
    sheet.id = "order-sheet";
    sheet.hidden = true;
    sheet.innerHTML = ''
        + '<div class="order-sheet-backdrop" data-close-order></div>'
        + '<div class="order-sheet-panel" role="dialog" aria-modal="true" aria-labelledby="order-sheet-title">'
        + '<button type="button" class="order-sheet-close" data-close-order aria-label="Close order">'
        + '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4 4 12"/></svg>'
        + '</button>'
        + '<p class="order-sheet-kicker">Your order</p>'
        + '<h2 id="order-sheet-title">At the counter</h2>'
        + '<p class="order-sheet-lead">Build your order here, then pay when you\'re ready.</p>'
        + '<div class="order-sheet-lines" id="order-lines"></div>'
        + '<div class="order-sheet-foot">'
        + '<div class="order-sheet-total"><span>Total</span><strong id="order-total">RM 0.00</strong></div>'
        + '<button type="button" class="order-sheet-done" id="order-done">Proceed to payment</button>'
        + '</div></div>';
    document.body.appendChild(sheet);

    const lines = sheet.querySelector("#order-lines");

    function renderOrder() {
        const items = readList("ctfly-cart");
        const total = items.reduce(function (sum, item) { return sum + item.price * item.qty; }, 0);
        lines.replaceChildren();
        if (items.length === 0) {
            const emptyLine = document.createElement("p");
            emptyLine.className = "order-sheet-empty";
            emptyLine.textContent = "Nothing in this order yet.";
            lines.appendChild(emptyLine);
        } else {
            items.forEach(function (item) {
                const row = document.createElement("div");
                row.className = "order-line";
                const copy = document.createElement("div");
                copy.className = "order-line-copy";
                const name = document.createElement("h3");
                name.textContent = item.name;
                const each = document.createElement("p");
                each.textContent = money(item.price) + " each";
                copy.append(name, each);
                const qty = document.createElement("div");
                qty.className = "order-qty";
                qty.append(qtyButton(item, -1, "−", "Remove one " + item.name), qtyCount(item.qty), qtyButton(item, 1, "+", "Add one " + item.name));
                const lineTotal = document.createElement("p");
                lineTotal.className = "order-line-total";
                lineTotal.textContent = money(item.price * item.qty);
                row.append(copy, qty, lineTotal);
                lines.appendChild(row);
            });
        }
        sheet.querySelector("#order-total").textContent = money(total);
    }

    function qtyButton(item, delta, label, accessibleName) {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.id = item.id;
        button.dataset.qty = String(delta);
        button.textContent = label;
        button.setAttribute("aria-label", accessibleName);
        return button;
    }

    function qtyCount(quantity) {
        const count = document.createElement("span");
        count.textContent = String(quantity);
        return count;
    }

    function openOrder() {
        renderOrder();
        sheet.hidden = false;
        document.body.classList.add("order-open");
        sheet.querySelector(".order-sheet-close").focus();
    }

    function closeOrder() {
        sheet.hidden = true;
        document.body.classList.remove("order-open");
        cartControl.focus();
    }

    cartControl.addEventListener("click", function (event) {
        event.preventDefault();
        openOrder();
    });

    sheet.addEventListener("click", function (event) {
        if (event.target.closest("[data-close-order]")) {
            closeOrder();
            return;
        }
        const qty = event.target.closest("[data-qty]");
        if (!qty) return;
        const items = readList("ctfly-cart");
        const found = items.find(function (item) { return item.id === qty.dataset.id; });
        if (!found) return;
        found.qty += Number(qty.dataset.qty);
        writeList("ctfly-cart", items.filter(function (item) { return item.qty > 0; }));
        paintHeaderCart();
        renderOrder();
    });

    sheet.querySelector("#order-done").addEventListener("click", function () {
        if (location.pathname.replace(/\\/g, "/").indexOf("/checkout/") !== -1) {
            closeOrder();
            return;
        }
        window.location.href = "../checkout/checkout.html";
    });

    document.addEventListener("keydown", function (event) {
        if (sheet.hidden || event.key !== "Escape") return;
        closeOrder();
    });
}

mountOrderSheet();

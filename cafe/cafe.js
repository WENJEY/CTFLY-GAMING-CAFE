const menuGrid = document.getElementById("menu");
const empty = document.getElementById("menu-empty");
const supabaseClient = supabase.createClient(
    "https://mwoaaoggnqefmnnywall.supabase.co",
    "sb_publishable_63-OWhdwJ7YlbwmtMs-0Ug_Ptzc1how"
);
let category = "all";

const categoryOrder = ["Drinks", "Meals", "Snacks", "Sweets", "Combos"];

function cleanLabel(value) {
    return String(value || "").replace(/\s+/g, " ").trim();
}

function categoryRank(name) {
    const index = categoryOrder.indexOf(cleanLabel(name));
    return index === -1 ? categoryOrder.length : index;
}

function categorySlug(name) {
    return cleanLabel(name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "menu";
}

function requestedSlug() {
    const slug = (location.hash || "#all").slice(1);
    if (slug === "all") return "all";
    return categoryOrder.some(function (name) { return categorySlug(name) === slug; }) ? slug : "all";
}

let selectedSlug = requestedSlug();

function priceSen(price) {
    return Math.round(Number(price) * 100);
}

function svgIcon(className, paths) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", className);
    svg.setAttribute("width", "16");
    svg.setAttribute("height", "16");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.75");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    paths.forEach(function (d) {
        const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        path.setAttribute("d", d);
        svg.appendChild(path);
    });
    return svg;
}

function filterButton(id, label, pressed) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.category = id;
    button.dataset.slug = id === "all" ? "all" : categorySlug(label);
    button.setAttribute("aria-pressed", String(pressed));
    button.textContent = label;
    return button;
}

function paintCafeFilters() {
    const filters = document.getElementById("menu-filters");
    filters.replaceChildren(filterButton("all", "All", selectedSlug === "all"));
    categoryOrder.forEach(function (name) {
        filters.appendChild(filterButton(categorySlug(name), name, categorySlug(name) === selectedSlug));
    });
}

function menuCard(product, categoryName) {
    const sen = priceSen(product.price);
    const name = cleanLabel(product.name);
    const article = document.createElement("article");
    article.className = "card menu-item";
    article.dataset.category = product.category_id || "";
    article.dataset.name = name;

    const photo = document.createElement("div");
    photo.className = "menu-item-photo";
    if (product.image_url) {
        const img = document.createElement("img");
        img.src = product.image_url;
        img.alt = "";
        photo.appendChild(img);
    }

    const tag = document.createElement("span");
    tag.className = "menu-item-tag";
    tag.textContent = categoryName || "Menu";

    const stepper = document.createElement("div");
    stepper.className = "menu-item-qty";
    stepper.hidden = true;
    const minus = document.createElement("button");
    minus.type = "button";
    minus.dataset.cardQty = "-1";
    minus.setAttribute("aria-label", "Remove one " + name);
    minus.textContent = "−";
    const count = document.createElement("span");
    count.textContent = "0";
    const plus = document.createElement("button");
    plus.type = "button";
    plus.dataset.cardQty = "1";
    plus.setAttribute("aria-label", "Add one " + name);
    plus.textContent = "+";
    stepper.append(minus, count, plus);

    const add = document.createElement("button");
    add.type = "button";
    add.className = "menu-item-add";
    add.dataset.add = product.product_id;
    add.dataset.name = name;
    add.dataset.price = String(sen);
    add.setAttribute("aria-label", "Add " + name + " to your order");
    add.append(
        svgIcon("icon-plus", ["M5 12h14", "M12 5v14"]),
        svgIcon("icon-check", ["M20 6 9 17l-5-5"])
    );
    photo.append(tag, stepper, add);

    const title = document.createElement("div");
    title.className = "menu-item-title";
    const heading = document.createElement("h3");
    heading.textContent = name;
    const rule = document.createElement("span");
    rule.className = "menu-item-rule";
    rule.setAttribute("aria-hidden", "true");
    const price = document.createElement("p");
    price.className = "price";
    price.textContent = money(sen);
    title.append(heading, rule, price);

    const foot = document.createElement("div");
    foot.className = "menu-item-foot";
    const notes = document.createElement("p");
    notes.className = "menu-item-notes";
    notes.textContent = cleanLabel(product.description);
    foot.appendChild(notes);

    article.append(photo, title, foot);
    return article;
}

async function loadMenu() {
    selectedSlug = requestedSlug();
    paintCafeFilters();
    const [{ data: categories, error: categoryError }, { data: products, error: productError }] = await Promise.all([
        supabaseClient.from("Category").select("category_id, category_name, category_type"),
        supabaseClient.from("Product").select("product_id, category_id, name, description, price, image_url, is_available").eq("is_available", true)
    ]);
    if (categoryError || productError) {
        empty.hidden = false;
        empty.textContent = "The menu could not be loaded.";
        return;
    }

    const cafeIds = {};
    const names = {};
    const sortedCategories = (categories || []).filter(function (row) {
        return cleanLabel(row.category_type).toLowerCase() === "cafe";
    }).sort(function (a, b) {
        const byCategory = categoryRank(a.category_name) - categoryRank(b.category_name);
        if (byCategory !== 0) return byCategory;
        return cleanLabel(a.category_name).localeCompare(cleanLabel(b.category_name));
    });
    sortedCategories.forEach(function (row) {
        cafeIds[row.category_id] = true;
    });
    const cafeProducts = (products || []).filter(function (row) {
        return cafeIds[row.category_id];
    });
    const filters = document.getElementById("menu-filters");
    let matched = "all";
    filters.replaceChildren(filterButton("all", "All", selectedSlug === "all"));
    sortedCategories.forEach(function (row) {
        const label = cleanLabel(row.category_name) || "Menu";
        const slug = categorySlug(label);
        names[row.category_id] = label;
        if (slug === selectedSlug) matched = row.category_id;
        filters.appendChild(filterButton(row.category_id, label, slug === selectedSlug));
    });
    category = matched;

    const sortedProducts = cafeProducts.slice().sort(function (a, b) {
        const byCategory = categoryRank(names[a.category_id]) - categoryRank(names[b.category_id]);
        if (byCategory !== 0) return byCategory;
        return cleanLabel(a.name).localeCompare(cleanLabel(b.name));
    });
    menuGrid.replaceChildren();
    sortedProducts.forEach(function (row) {
        menuGrid.appendChild(menuCard(row, names[row.category_id]));
    });
    empty.textContent = "Nothing here yet. Try another search or category.";
    paintCart();
    filterMenu();
}

function cart() {
    return readList("ctfly-cart");
}

function paintCart() {
    const items = cart();
    const quantity = items.reduce(function (sum, item) { return sum + item.qty; }, 0);
    const total = items.reduce(function (sum, item) { return sum + item.price * item.qty; }, 0);
    const badge = document.getElementById("cart-count");
    const cartLink = document.getElementById("paybar");
    badge.hidden = quantity === 0;
    badge.textContent = String(quantity);
    cartLink.setAttribute("aria-label", quantity === 0
        ? "Order cart, empty"
        : "Order cart, " + quantity + (quantity === 1 ? " item, " : " items, ") + money(total));
    paintMenuQty(items);
}

function paintMenuQty(items) {
    menuGrid.querySelectorAll(".menu-item").forEach(function (card) {
        const add = card.querySelector("[data-add]");
        const stepper = card.querySelector(".menu-item-qty");
        const found = items.find(function (item) { return item.id === add.dataset.add; });
        const qty = found ? found.qty : 0;
        stepper.hidden = qty === 0;
        stepper.querySelector("span").textContent = String(qty);
        add.hidden = qty > 0;
    });
}

function filterMenu() {
    const query = document.getElementById("search").value.trim().toLowerCase();
    let shown = 0;
    menuGrid.querySelectorAll(".card").forEach(function (card) {
        const matchesCategory = category === "all" || card.dataset.category === category;
        const matchesQuery = card.dataset.name.toLowerCase().includes(query);
        const visible = matchesCategory && matchesQuery;
        card.hidden = !visible;
        if (visible) shown += 1;
    });
    empty.hidden = shown !== 0;
}

function flashAdded(button) {
    button.classList.add("is-added");
    clearTimeout(button._addedTimer);
    button._addedTimer = setTimeout(function () {
        button.classList.remove("is-added");
    }, 1400);
}

document.getElementById("menu-filters").addEventListener("click", function (event) {
    const button = event.target.closest("button");
    if (!button) return;
    category = button.dataset.category;
    selectedSlug = button.dataset.slug || "all";
    history.replaceState(null, "", "#" + selectedSlug);
    document.querySelectorAll("#menu-filters button").forEach(function (item) {
        item.setAttribute("aria-pressed", String(item === button));
    });
    filterMenu();
});

const search = document.getElementById("search");
const searchClear = document.getElementById("search-clear");

function syncSearchClear() {
    searchClear.hidden = search.value.length === 0;
}

search.addEventListener("input", function () {
    syncSearchClear();
    filterMenu();
});

searchClear.addEventListener("click", function () {
    search.value = "";
    syncSearchClear();
    filterMenu();
    search.focus();
});

menuGrid.addEventListener("click", function (event) {
    const step = event.target.closest("[data-card-qty]");
    if (step) {
        const add = step.closest(".menu-item").querySelector("[data-add]");
        changeQty(add.dataset.add, Number(step.dataset.cardQty), {
            name: add.dataset.name,
            price: Number(add.dataset.price)
        });
        return;
    }
    const add = event.target.closest("[data-add]");
    if (!add) return;
    changeQty(add.dataset.add, 1, {
        name: add.dataset.name,
        price: Number(add.dataset.price)
    });
    flashAdded(add);
});

const orderSheet = document.getElementById("order-sheet");
const orderLines = document.getElementById("order-lines");

function openOrder() {
    renderOrder();
    orderSheet.hidden = false;
    document.body.classList.add("order-open");
    orderSheet.querySelector(".order-sheet-close").focus();
}

function closeOrder() {
    orderSheet.hidden = true;
    document.body.classList.remove("order-open");
    document.getElementById("paybar").focus();
}

function renderOrder() {
    const items = cart();
    const total = items.reduce(function (sum, item) { return sum + item.price * item.qty; }, 0);
    orderLines.replaceChildren();
    if (items.length === 0) {
        const emptyLine = document.createElement("p");
        emptyLine.className = "order-sheet-empty";
        emptyLine.textContent = "Nothing in this order yet.";
        orderLines.appendChild(emptyLine);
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
            qty.append(
                qtyButton(item, -1, "−", "Remove one " + item.name),
                qtyCount(item.qty),
                qtyButton(item, 1, "+", "Add one " + item.name)
            );

            const lineTotal = document.createElement("p");
            lineTotal.className = "order-line-total";
            lineTotal.textContent = money(item.price * item.qty);

            row.append(copy, qty, lineTotal);
            orderLines.appendChild(row);
        });
    }
    document.getElementById("order-total").textContent = money(total);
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

function setQty(id, delta) {
    changeQty(id, delta);
}

function changeQty(id, delta, seed) {
    const items = cart();
    const found = items.find(function (item) { return item.id === id; });
    if (found) found.qty += delta;
    else if (delta > 0 && seed) items.push({ id: id, name: seed.name, price: seed.price, qty: delta });
    else return;
    writeList("ctfly-cart", items.filter(function (item) { return item.qty > 0; }));
    paintCart();
    if (!orderSheet.hidden) renderOrder();
}

document.getElementById("paybar").addEventListener("click", openOrder);

orderSheet.addEventListener("click", function (event) {
    if (event.target.closest("[data-close-order]")) {
        closeOrder();
        return;
    }
    const qty = event.target.closest("[data-qty]");
    if (!qty) return;
    setQty(qty.dataset.id, Number(qty.dataset.qty));
});

document.getElementById("order-done").addEventListener("click", function () {
    window.location.href = "../checkout/checkout.html";
});

document.addEventListener("keydown", function (event) {
    if (orderSheet.hidden || event.key !== "Escape") return;
    closeOrder();
});

paintCart();
loadMenu();

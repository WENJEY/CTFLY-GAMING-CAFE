const copy = {
    all: ["The club", "The whole club", "PCs, rooms, tables, simulators, and karts.", "Choose an activity, then reserve a time."],
    pc: ["L1 / Gaming", "Your next great game", "", "Rates per hour. Availability is confirmed when you reserve."],
    vip: ["L1 / Gaming", "Your next great game", "", "Price is for the whole room. Three guests use a 4-PC room."],
    pool: ["L2 / Billiards", "A whole floor for your crew", "", "Rates per hour. Availability is confirmed when you reserve."],
    snooker: ["L2 / Billiards", "A whole floor for your crew", "", "Rates per hour. Availability is confirmed when you reserve."],
    console: ["G / Social lounge", "Find your kind of play", "", "Rates per hour. Availability is confirmed when you reserve."],
    racing: ["G / Social lounge", "Find your kind of play", "", "Standard or private VIP cockpit. One driver per simulator."],
    arcade: ["G / Social lounge", "Find your kind of play", "", "Rates per hour. Sessions can be 30, 60, 90, or 120 minutes."],
    gokart: ["G / Kart circuit", "Take it outside", "", "Kart sessions: 10, 15, 30, or 60 minutes. One driver per kart."]
};

const knownKinds = {
    pc: "pc",
    "vip room": "vip",
    pool: "pool",
    snooker: "snooker",
    console: "console",
    "racing simulator": "racing",
    arcade: "arcade",
    "go-kart": "gokart"
};
const categoryOrder = ["pc", "vip", "pool", "snooker", "console", "racing", "arcade", "gokart"];
const categoryLabels = {
    pc: "PC",
    vip: "VIP Room",
    pool: "Pool",
    snooker: "Snooker",
    console: "Console",
    racing: "Racing Simulator",
    arcade: "Arcade",
    gokart: "Go-kart"
};

const supabaseClient = supabase.createClient(
    "https://mwoaaoggnqefmnnywall.supabase.co",
    "sb_publishable_63-OWhdwJ7YlbwmtMs-0Ug_Ptzc1how"
);
const filters = document.getElementById("kind-filters");
const topArea = document.querySelector(".top-area");
const catalog = document.getElementById("catalog");
const catalogEmpty = document.getElementById("catalog-empty");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let shownKind = "";

function cleanLabel(value) {
    return String(value || "").replace(/\s+/g, " ").trim();
}

function kindSlug(name) {
    const key = cleanLabel(name).toLowerCase();
    if (knownKinds[key]) return knownKinds[key];
    return key.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "activity";
}

function categoryRank(kind) {
    const index = categoryOrder.indexOf(kind);
    return index === -1 ? categoryOrder.length : index;
}

function players(capacity) {
    const count = Number(capacity) || 1;
    return count + (count === 1 ? " player" : " players");
}

function requestedKind() {
    const kind = (location.hash || "#all").slice(1);
    if (kind === "all" || categoryLabels[kind]) return kind;
    return "all";
}

function paintKindFilters(selected) {
    filters.replaceChildren(filterButton("all", "All", selected === "all"));
    categoryOrder.forEach(function (kind) {
        filters.appendChild(filterButton(kind, categoryLabels[kind], kind === selected));
    });
}

function paintFloor(kind) {
    const text = (copy[kind] || copy.all).slice();
    document.getElementById("floor-label").textContent = text[0];
    document.getElementById("floor-title").textContent = text[1];
    document.getElementById("floor-count").textContent = kind === "all" ? text[2] : "";
    document.getElementById("floor-note").textContent = text[3];
    topArea.dataset.kind = kind;
}

function filterButton(kind, label, pressed) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.kind = kind;
    button.setAttribute("aria-pressed", String(pressed));
    button.textContent = label;
    return button;
}

function resourceCard(resource, kind, categoryName) {
    const name = cleanLabel(resource.name);
    const available = cleanLabel(resource.status).toLowerCase() === "available";
    const article = document.createElement("article");
    article.className = "card";
    article.dataset.kind = kind;

    const label = document.createElement("p");
    label.className = "card-label";
    label.textContent = cleanLabel(resource.zone) || categoryName;

    const heading = document.createElement("h3");
    heading.textContent = name;

    const description = document.createElement("p");
    description.textContent = cleanLabel(resource.description);

    const price = document.createElement("p");
    price.className = "price";
    price.textContent = money(Number(resource.rate) || 0) + " / hr";

    const button = document.createElement("button");
    button.type = "button";
    button.className = "button reserve";
    button.dataset.name = name;
    button.dataset.detail = "60 min · " + players(resource.capacity);
    button.dataset.total = String(Number(resource.rate) || 0);
    button.textContent = available ? "Reserve" : cleanLabel(resource.status) || "Unavailable";
    button.disabled = !available;

    article.append(label, heading, description, price, button);
    return article;
}

function visibleCards(kind) {
    return Array.from(catalog.querySelectorAll(".card")).filter(function (card) {
        return kind === "all" || card.dataset.kind === kind;
    });
}

function applyKind(kind) {
    const button = filters.querySelector('button[data-kind="' + kind + '"]');
    const label = button ? button.textContent : "The club";
    const text = (copy[kind] || [label, label, "", "Rates per hour. Availability is confirmed when you reserve."]).slice();
    const count = visibleCards(kind).length;
    if (kind !== "all") {
        text[2] = count + (count === 1 ? " facility. Choose your time." : " facilities. Choose your time.");
    }
    document.getElementById("floor-label").textContent = text[0];
    document.getElementById("floor-title").textContent = text[1];
    document.getElementById("floor-count").textContent = text[2];
    document.getElementById("floor-note").textContent = text[3];
    topArea.dataset.kind = kind;
    filters.querySelectorAll("button").forEach(function (item) {
        item.setAttribute("aria-pressed", String(item.dataset.kind === kind));
    });
    catalog.querySelectorAll(".card").forEach(function (card) {
        card.hidden = kind !== "all" && card.dataset.kind !== kind;
    });
    catalogEmpty.hidden = count !== 0;
    if (count === 0) catalogEmpty.textContent = "Nothing here yet.";
}

function playArrival() {
    if (reduceMotion) return;
    topArea.classList.remove("is-arriving");
    catalog.classList.remove("is-arriving");
    void topArea.offsetWidth;
    topArea.classList.add("is-arriving");
    catalog.classList.add("is-arriving");
}

function showKind(kind, animate) {
    if (!filters.querySelector('button[data-kind="' + kind + '"]')) kind = "all";
    if (kind === shownKind) return;
    applyKind(kind);
    shownKind = kind;
    if (animate) playArrival();
}

filters.addEventListener("click", function (event) {
    const button = event.target.closest("button");
    if (!button) return;
    showKind(button.dataset.kind, true);
    history.replaceState(null, "", "#" + button.dataset.kind);
});

catalog.addEventListener("click", function (event) {
    const button = event.target.closest(".reserve");
    if (!button || button.disabled) return;
    const bookings = readList("ctfly-bookings");
    bookings.unshift({
        id: String(Date.now()),
        name: button.dataset.name,
        detail: button.dataset.detail,
        total: Number(button.dataset.total),
        status: "Reserved",
        when: stamp()
    });
    writeList("ctfly-bookings", bookings);
    const note = document.getElementById("reserve-note");
    note.hidden = false;
    note.textContent = button.dataset.name + " is on your plans. Pay at the counter to confirm it.";
});

async function loadCatalog() {
    const openingKind = requestedKind();
    paintKindFilters(openingKind);
    paintFloor(openingKind);
    const [{ data: categories, error: categoryError }, { data: resources, error: resourceError }] = await Promise.all([
        supabaseClient.from("Category").select("category_id, category_name, category_type"),
        supabaseClient.from("Resource").select("resource_id, name, zone, status, rate, description, capacity, category_id")
    ]);
    if (categoryError || resourceError) {
        catalogEmpty.hidden = false;
        catalogEmpty.textContent = "The club could not be loaded.";
        return;
    }

    const names = {};
    const kinds = {};
    const resourceCategories = (categories || []).filter(function (row) {
        return cleanLabel(row.category_type).toLowerCase() === "resource";
    }).sort(function (a, b) {
        const byCategory = categoryRank(kindSlug(a.category_name)) - categoryRank(kindSlug(b.category_name));
        if (byCategory !== 0) return byCategory;
        return cleanLabel(a.category_name).localeCompare(cleanLabel(b.category_name));
    });
    filters.replaceChildren(filterButton("all", "All", openingKind === "all"));
    resourceCategories.forEach(function (row) {
        const label = cleanLabel(row.category_name) || "Activity";
        const kind = kindSlug(label);
        names[row.category_id] = label;
        kinds[row.category_id] = kind;
        filters.appendChild(filterButton(kind, label, kind === openingKind));
    });

    const rows = (resources || []).filter(function (row) {
        return kinds[row.category_id];
    }).sort(function (a, b) {
        const byCategory = categoryRank(kinds[a.category_id]) - categoryRank(kinds[b.category_id]);
        if (byCategory !== 0) return byCategory;
        return cleanLabel(a.name).localeCompare(cleanLabel(b.name));
    });
    catalog.replaceChildren();
    rows.forEach(function (row) {
        const card = resourceCard(row, kinds[row.category_id], names[row.category_id]);
        card.hidden = openingKind !== "all" && kinds[row.category_id] !== openingKind;
        catalog.appendChild(card);
    });

    shownKind = "";
    showKind(openingKind, false);
}

loadCatalog();

const tabs = {
    spaces: {
        key: "ctfly-bookings",
        emptyTitle: "No reservations yet",
        emptyBody: "Your next session starts in Booking.",
        href: "../booking/booking.html",
        link: "Find a PC"
    },
    orders: {
        key: "ctfly-orders",
        emptyTitle: "Your cravings belong here",
        emptyBody: "Explore drinks and food in the cafe.",
        href: "../cafe/cafe.html",
        link: "Open the cafe"
    },
    receipts: {
        key: "ctfly-receipts",
        emptyTitle: "No receipts yet",
        emptyBody: "Completed payments will appear here.",
        href: "../checkout/checkout.html",
        link: "Review checkout"
    },
    payments: {
        key: "ctfly-payments",
        emptyTitle: "No payments yet",
        emptyBody: "Online payments will appear here.",
        href: "../checkout/checkout.html",
        link: "Review checkout"
    }
};

let current = "spaces";

function entry(title, lines, amount) {
    const article = document.createElement("article");
    article.className = "entry";
    const heading = document.createElement("h3");
    heading.textContent = title;
    article.appendChild(heading);
    if (amount) {
        const price = document.createElement("p");
        price.className = "entry-amount";
        price.textContent = amount;
        article.appendChild(price);
    }
    lines.forEach(function (line) {
        if (!line) return;
        const p = document.createElement("p");
        p.textContent = line;
        article.appendChild(p);
    });
    return article;
}

function paint(tab) {
    current = tab;
    document.querySelectorAll("#plan-tabs button").forEach(function (button) {
        button.setAttribute("aria-selected", String(button.dataset.tab === tab));
        button.setAttribute("aria-pressed", String(button.dataset.tab === tab));
    });
    const list = document.getElementById("plan-list");
    const spec = tabs[tab];
    const rows = readList(spec.key);
    list.innerHTML = "";
    if (rows.length === 0) {
        const empty = entry(spec.emptyTitle, [spec.emptyBody]);
        const link = document.createElement("a");
        link.className = "text-link";
        link.href = spec.href;
        link.textContent = spec.link;
        empty.appendChild(link);
        list.appendChild(empty);
        return;
    }
    rows.forEach(function (row) {
        if (tab === "spaces") {
            list.appendChild(entry(row.name, [row.status, row.detail, row.when], money(row.total)));
        } else if (tab === "orders") {
            const lines = (row.items || []).map(function (item) {
                return item.qty + " × " + item.name;
            });
            lines.push("Paid");
            lines.push(row.when);
            list.appendChild(entry("Order " + row.id.slice(-6), lines, money(row.total)));
        } else if (tab === "receipts") {
            list.appendChild(entry(row.kind, [row.method, row.when], money(row.total)));
        } else {
            list.appendChild(entry(row.status, [row.kind, row.method, row.reference, row.when], money(row.total)));
        }
    });
}

document.getElementById("plan-tabs").addEventListener("click", function (event) {
    const button = event.target.closest("button");
    if (!button) return;
    history.replaceState(null, "", "#" + button.dataset.tab);
    paint(button.dataset.tab);
});

const start = (location.hash || "#spaces").slice(1);
paint(tabs[start] ? start : "spaces");

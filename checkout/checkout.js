const items = readList("ctfly-cart");
const lines = document.getElementById("lines");
const total = items.reduce(function (sum, item) { return sum + item.price * item.qty; }, 0);
const due = document.getElementById("due");

if (items.length === 0) {
    due.hidden = true;
    document.getElementById("pay-form").hidden = true;
    const empty = document.createElement("p");
    empty.className = "till-empty";
    empty.textContent = "The cart is empty.";
    const link = document.createElement("a");
    link.className = "till-link";
    link.href = "../cafe/cafe.html";
    link.textContent = "Open the cafe";
    lines.append(empty, link);
} else {
    due.textContent = money(total);
    items.forEach(function (item) {
        const row = document.createElement("div");
        row.className = "slip-line";

        const name = document.createElement("p");
        name.className = "slip-name";
        name.textContent = item.name;

        const qty = document.createElement("p");
        qty.className = "slip-qty";
        qty.textContent = String(item.qty);

        const amount = document.createElement("p");
        amount.className = "slip-amount";
        amount.textContent = money(item.price * item.qty);

        row.append(name, qty, amount);
        lines.appendChild(row);
    });
}

document.getElementById("pay-form").addEventListener("submit", function (event) {
    event.preventDefault();
    if (items.length === 0) return;
    const method = new FormData(event.target).get("method");
    const id = String(Date.now());
    const when = stamp();
    const orders = readList("ctfly-orders");
    orders.unshift({ id: id, items: items, total: total, when: when });
    writeList("ctfly-orders", orders);
    const receipts = readList("ctfly-receipts");
    receipts.unshift({ kind: "Order", total: total, method: method, when: when });
    writeList("ctfly-receipts", receipts);
    const payments = readList("ctfly-payments");
    payments.unshift({
        status: "Succeeded",
        kind: "Order",
        total: total,
        method: method,
        reference: "CTFLY-" + id.slice(-6),
        when: when
    });
    writeList("ctfly-payments", payments);
    const current = readObject("ctfly-profile");
    const points = Number(current.points) || 0;
    const spent = Number(current.spent) || 0;
    localStorage.setItem("ctfly-profile", JSON.stringify({
        points: points + Math.floor(total / 100),
        spent: spent + total
    }));
    writeList("ctfly-cart", []);
    if (typeof paintHeaderCart === "function") paintHeaderCart();
    document.getElementById("checkout-box").hidden = true;
    document.getElementById("done").hidden = false;
    document.getElementById("done-amount").textContent = money(total);
    document.getElementById("done-method").textContent = method;
});

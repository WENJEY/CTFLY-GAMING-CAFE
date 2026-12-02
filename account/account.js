function profile() {
    const value = readObject("ctfly-profile");
    return {
        points: Number(value.points) || 0,
        spent: Number(value.spent) || 0
    };
}

function tierName(spent) {
    if (spent >= 100000) return "Gold";
    if (spent >= 30000) return "Silver";
    return "Bronze";
}

function paintPass() {
    const current = profile();
    const name = tierName(current.spent);
    const next = current.spent < 30000 ? 30000 : 100000;
    document.getElementById("tier").textContent = name + " member";
    document.getElementById("points").textContent = String(current.points);
    const note = document.getElementById("tier-note");
    if (current.spent >= 100000) {
        note.textContent = "Gold unlocked. 10% off your next bill.";
        document.getElementById("tier-bar").style.width = "100%";
    } else {
        const label = next === 30000 ? "Silver, 5% off the next bill" : "Gold, 10% off the next bill";
        note.textContent = money(next - current.spent) + " to " + label + ".";
        document.getElementById("tier-bar").style.width = Math.min(100, (current.spent / next) * 100) + "%";
    }
    document.querySelectorAll("#rewards button").forEach(function (button) {
        const cost = Number(button.parentElement.dataset.points);
        button.disabled = current.points < cost;
    });
    const vouchers = readList("ctfly-redemptions");
    const section = document.getElementById("voucher-section");
    const list = document.getElementById("vouchers");
    section.hidden = vouchers.length === 0;
    list.innerHTML = "";
    vouchers.forEach(function (voucher) {
        const card = document.createElement("article");
        card.className = "panel";
        card.innerHTML = "<h3></h3><p></p>";
        card.querySelector("h3").textContent = voucher.name;
        card.querySelector("p").textContent = "Voucher " + voucher.id.slice(-8) + " · " + voucher.when;
        list.appendChild(card);
    });
}

document.getElementById("rewards").addEventListener("click", function (event) {
    const button = event.target.closest("button");
    if (!button || button.disabled) return;
    const card = button.parentElement;
    const cost = Number(card.dataset.points);
    const current = profile();
    if (current.points < cost) return;
    current.points -= cost;
    localStorage.setItem("ctfly-profile", JSON.stringify(current));
    const vouchers = readList("ctfly-redemptions");
    vouchers.unshift({
        id: String(Date.now()),
        name: card.querySelector("h3").textContent,
        when: stamp()
    });
    writeList("ctfly-redemptions", vouchers);
    paintPass();
});

document.getElementById("sign-out").addEventListener("click", function () {
    sessionStorage.removeItem("ctfly-user");
});

paintPass();

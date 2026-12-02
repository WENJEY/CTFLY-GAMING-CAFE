const button = document.getElementById("account-button");
const menu = document.getElementById("account-menu");
const emailLabel = document.getElementById("account-email");
const initialsLabel = document.getElementById("account-initials");
const logoutLink = document.getElementById("logout-link");

function paintSignedInUser() {
    let saved = {};
    try {
        saved = JSON.parse(sessionStorage.getItem("ctfly-user") || "{}");
    } catch {
        saved = {};
    }

    const email = saved.email || "";
    const name = saved.name || email;
    const source = name.trim();
    const parts = source.split(/\s+/).filter(Boolean);
    const initials = (parts.length > 1 ? parts[0][0] + parts[1][0] : source.slice(0, 2)).toUpperCase();

    if (emailLabel) emailLabel.textContent = email || "Your account";
    if (initialsLabel) initialsLabel.textContent = initials || "CT";

    const greetingName = document.getElementById("greeting-name");
    const firstName = (saved.name || "").trim().split(/\s+/)[0] || "player";
    if (greetingName) {
        greetingName.textContent = firstName.charAt(0).toUpperCase() + firstName.slice(1);
    }

    const passName = document.getElementById("pass-name");
    if (passName) {
        passName.textContent = (saved.name || "").trim() || "Join the club";
    }
}

paintSignedInUser();
window.addEventListener("ctfly-user-ready", paintSignedInUser);

function closeMenu() {
    if (!menu || !button) return;
    menu.hidden = true;
    button.setAttribute("aria-expanded", "false");
}

if (button && menu) {
    button.addEventListener("click", function (event) {
        event.stopPropagation();
        const open = menu.hidden;
        menu.hidden = !open;
        button.setAttribute("aria-expanded", String(open));
    });

    menu.addEventListener("click", function (event) {
        event.stopPropagation();
    });

    document.addEventListener("click", closeMenu);
    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape") closeMenu();
    });
}

if (logoutLink) {
    logoutLink.addEventListener("click", function () {
        sessionStorage.removeItem("ctfly-user");
    });
}

(function paintHeaderCart() {
    const badge = document.getElementById("cart-count");
    const cartControl = document.getElementById("paybar");
    if (!badge || !cartControl) return;
    let items = [];
    try {
        const value = JSON.parse(localStorage.getItem("ctfly-cart") || "[]");
        items = Array.isArray(value) ? value : [];
    } catch {
        items = [];
    }
    const quantity = items.reduce(function (sum, item) { return sum + item.qty; }, 0);
    const total = items.reduce(function (sum, item) { return sum + item.price * item.qty; }, 0);
    badge.hidden = quantity === 0;
    badge.textContent = String(quantity);
    cartControl.setAttribute("aria-label", quantity === 0
        ? "Order cart, empty"
        : "Order cart, " + quantity + (quantity === 1 ? " item, " : " items, ") + "RM " + (total / 100).toFixed(2));
})();

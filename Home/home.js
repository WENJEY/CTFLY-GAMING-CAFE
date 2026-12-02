const button = document.getElementById("account-button");
const menu = document.getElementById("account-menu");
const emailLabel = document.getElementById("account-email");
const initialsLabel = document.getElementById("account-initials");
const logoutLink = document.getElementById("logout-link");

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

emailLabel.textContent = email || "Your account";
initialsLabel.textContent = initials || "CT";

const greetingName = document.getElementById("greeting-name");
const firstName = (saved.name || "").trim().split(/\s+/)[0] || "player";
if (greetingName) {
    greetingName.textContent = firstName.charAt(0).toUpperCase() + firstName.slice(1);
}

function closeMenu() {
    menu.hidden = true;
    button.setAttribute("aria-expanded", "false");
}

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
    if (event.key === "Escape") {
        closeMenu();
    }
});

logoutLink.addEventListener("click", function () {
    sessionStorage.removeItem("ctfly-user");
});

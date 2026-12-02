const settings = readObject("ctfly-settings");
const language = settings.language === "ms" ? "ms" : "en";
const background = ["charcoal", "navy", "forest", "plum"].includes(settings.background) ? settings.background : "charcoal";
const rooms = {
    charcoal: "#0B1013",
    navy: "#0B1731",
    forest: "#0A241E",
    plum: "#24132C"
};

function paintRoom(value) {
    document.body.style.backgroundColor = rooms[value] || rooms.charcoal;
}

document.querySelector('input[name="language"][value="' + language + '"]').checked = true;
document.querySelector('input[name="background"][value="' + background + '"]').checked = true;
paintRoom(background);

document.querySelectorAll('input[name="language"], input[name="background"]').forEach(function (input) {
    input.addEventListener("change", function () {
        const next = readObject("ctfly-settings");
        next[input.name] = input.value;
        localStorage.setItem("ctfly-settings", JSON.stringify(next));
        if (input.name === "background") paintRoom(input.value);
    });
});

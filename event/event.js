function paintEntries() {
    const entries = readList("ctfly-events");
    document.querySelectorAll("[data-event]").forEach(function (card) {
        const mine = entries.find(function (entry) { return entry.id === card.dataset.event; });
        const form = card.querySelector("form");
        const line = card.querySelector(".team-line");
        if (!mine) return;
        form.hidden = true;
        line.hidden = false;
        line.textContent = "Your team: " + mine.team + ". Entry fee payable at the counter.";
    });
}

document.getElementById("events").addEventListener("submit", function (event) {
    event.preventDefault();
    const card = event.target.closest("[data-event]");
    const team = new FormData(event.target).get("team").trim();
    const entries = readList("ctfly-events").filter(function (entry) {
        return entry.id !== card.dataset.event;
    });
    entries.unshift({
        id: card.dataset.event,
        name: card.querySelector("h3").textContent,
        team: team,
        fee: Number(card.dataset.fee),
        when: stamp()
    });
    writeList("ctfly-events", entries);
    paintEntries();
});

paintEntries();

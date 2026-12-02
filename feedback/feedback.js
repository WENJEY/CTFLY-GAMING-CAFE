const body = document.querySelector('#feedback-form textarea[name="body"]');
const count = document.getElementById("count");
body.addEventListener("input", function () {
    count.textContent = body.value.length + " / 2000";
});

function paintFeedback() {
    const rows = readList("ctfly-feedback");
    const section = document.getElementById("my-feedback");
    const list = document.getElementById("feedback-list");
    section.hidden = rows.length === 0;
    list.innerHTML = "";
    rows.forEach(function (row) {
        const card = document.createElement("article");
        card.className = "sent-note";
        card.innerHTML = "<p class=\"sent-meta\"></p><h3></h3><p class=\"sent-body\"></p><p class=\"sent-when\"></p>";
        card.querySelector(".sent-meta").textContent = row.category + ", " + row.rating + " of 5";
        card.querySelector("h3").textContent = row.title;
        card.querySelector(".sent-body").textContent = row.body;
        card.querySelector(".sent-when").textContent = row.when;
        list.appendChild(card);
    });
}

document.getElementById("feedback-form").addEventListener("submit", function (event) {
    event.preventDefault();
    const data = new FormData(event.target);
    const title = String(data.get("title") || "").trim();
    const text = String(data.get("body") || "").trim();
    const hint = document.getElementById("feedback-hint");
    const done = document.getElementById("feedback-done");
    if (title.length < 3 || title.length > 120 || text.length < 10 || text.length > 2000) {
        hint.hidden = false;
        done.hidden = true;
        return;
    }
    const rows = readList("ctfly-feedback");
    rows.unshift({
        title: title,
        body: text,
        category: data.get("category"),
        rating: String(data.get("rating")).slice(0, 1),
        when: stamp()
    });
    writeList("ctfly-feedback", rows);
    event.target.reset();
    count.textContent = "0 / 2000";
    hint.hidden = true;
    done.hidden = false;
    paintFeedback();
});

paintFeedback();

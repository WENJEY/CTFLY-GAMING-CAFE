// Google returns here. Save the same session the home page already reads, then open home.
const supabaseClient = supabase.createClient(
    "https://mwoaaoggnqefmnnywall.supabase.co",
    "sb_publishable_63-OWhdwJ7YlbwmtMs-0Ug_Ptzc1how",
    { auth: { detectSessionInUrl: false, flowType: "pkce" } }
);

const status = document.getElementById("status");

function showLoginLink(message) {
    status.textContent = message;
    const link = document.createElement("p");
    link.innerHTML = '<a href="login.html">Back to log in</a>';
    status.after(link);
}

async function finishGoogleLogin() {
    const params = new URLSearchParams(window.location.search);
    const returnedError = params.get("error_description") || params.get("error");
    if (returnedError) {
        showLoginLink(returnedError);
        return;
    }

    const code = params.get("code");
    const exchanged = code
        ? await supabaseClient.auth.exchangeCodeForSession(code)
        : await supabaseClient.auth.getSession();
    const session = exchanged.data && (exchanged.data.session || null);
    if (exchanged.error || !session || !session.user) {
        showLoginLink("Google sign-in did not finish. Try again.");
        return;
    }

    const details = session.user.user_metadata || {};
    const name = details.full_name || details.name || "";
    const saved = await supabaseClient.rpc("save_google_user", {
        p_full_name: name
    });
    if (saved.error || !saved.data) {
        showLoginLink((saved.error && saved.error.message) || "Could not save this Google account.");
        return;
    }

    const account = typeof saved.data === "string" ? JSON.parse(saved.data) : saved.data;
    const savedName = [account.first_name, account.last_name].filter(function (part) {
        return part && part !== "-";
    }).join(" ");
    sessionStorage.setItem("ctfly-user", JSON.stringify({
        email: account.email || session.user.email || "",
        name: savedName || name
    }));
    window.location.replace("../Home/home.html");
}

finishGoogleLogin();

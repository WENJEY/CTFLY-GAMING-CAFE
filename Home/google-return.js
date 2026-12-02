// Google returns to the login page, which forwards the token here before the form is shown.
(function () {
    const returned = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const accessToken = returned.get("access_token");
    if (!accessToken) return;

    history.replaceState(null, "", window.location.pathname + window.location.search);

    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
    script.onload = function () {
        const supabaseClient = supabase.createClient(
            "https://mwoaaoggnqefmnnywall.supabase.co",
            "sb_publishable_63-OWhdwJ7YlbwmtMs-0Ug_Ptzc1how"
        );
        supabaseClient.functions.invoke("google-login", {
            body: { access_token: accessToken }
        }).then(function (result) {
            return readGoogleResult(result);
        }).then(function (account) {
            if (!account) {
                window.location.replace("../login/login.html");
                return;
            }
            const savedName = [account.first_name, account.last_name].filter(function (part) {
                return part && part !== "-";
            }).join(" ");
            sessionStorage.setItem("ctfly-user", JSON.stringify({
                email: account.email || "",
                name: savedName
            }));
            window.dispatchEvent(new Event("ctfly-user-ready"));
        });
    };
    script.onerror = function () {
        sessionStorage.setItem("ctfly-login-error", "Could not sign in with Google. Try again.");
        window.location.replace("../login/login.html");
    };
    document.body.appendChild(script);

    async function readGoogleResult(result) {
        const data = result.data;
        const error = result.error;
        if (!error && data && data.ok === true) return data.user || {};

        let message = data && data.message;
        if (!message && error && error.context && error.context.json) {
            try {
                const failed = await error.context.json();
                message = failed && failed.message;
            } catch (ignored) {
                message = "";
            }
        }
        sessionStorage.setItem("ctfly-login-error", message || "Could not sign in with Google. Try again.");
        return null;
    }
})();

// Paste the Web client ID from Google Cloud Console.
// The same value must be saved as the GOOGLE_CLIENT_ID secret for the google-login function.
const GOOGLE_CLIENT_ID = "718694511617-st6vpsp4lokv4kn1rd4tp0l32tkekql2.apps.googleusercontent.com";

const supabaseClient = supabase.createClient(
    "https://mwoaaoggnqefmnnywall.supabase.co",
    "sb_publishable_63-OWhdwJ7YlbwmtMs-0Ug_Ptzc1how"
);

// Kept only until the profile form is saved. It is not written to storage.
let googleToken = "";
    
    function setToggleVisible(){
        const password = document.getElementById("password");
        const togglePassword = document.getElementById("togglePassword");
        const icon = document.getElementById("eye-icon");


        togglePassword.addEventListener("click", function() {

            if (password.type === "password") {
                password.type = "text";
                icon.src = "../Image/Hidden Eye Icons.png";
                togglePassword.title = "Hide password";
            } else {
                password.type = "password";
                icon.src = "../Image/Visible Eye Icons.png";
                togglePassword.title = "Show password"
            }

        });
    }

    function setLogin() {
        const form = document.getElementById("login-form");
        const button = form.querySelector(".login-button");
        form.addEventListener("submit", async function (event) {
            event.preventDefault();
            if (button.disabled) return;

            const email = document.getElementById("email").value;
            const password = document.getElementById("password").value;
            button.disabled = true;
            button.innerHTML = '<span class="spinner" aria-hidden="true"></span>';
            showLoginMessage("");

            const { data, error } = await supabaseClient.rpc("login_user", {
                p_email: email,
                p_password: password
            });

            if (error || !data) {
                button.disabled = false;
                button.textContent = "Log in";
                showLoginMessage("Invalid email or password.");
                return;
            }

            const savedEmail = data.email;
            const savedName = [data.first_name, data.last_name].filter(Boolean).join(" ");
            alert("Welcome, " + (savedName || savedEmail));
            sessionStorage.setItem("ctfly-user", JSON.stringify({
                email: savedEmail,
                name: savedName
            }));
            window.location.href = "../Home/home.html";
        });
    }
    
    function showLoginMessage(text) {
        const message = document.getElementById("login-message");
        if (message) message.textContent = text || "";
    }

    function openHome(account) {
        const savedName = [account.first_name, account.last_name].filter(function (part) {
            return part && part !== "-";
        }).join(" ");
        sessionStorage.setItem("ctfly-user", JSON.stringify({
            email: account.email || "",
            name: savedName
        }));
        window.location.href = "../Home/home.html";
    }

    // The access token is checked by the Edge Function. This page only sends it.
    async function sendGoogleToken(extra) {
        const body = Object.assign({ access_token: googleToken }, extra || {});
        const { data, error } = await supabaseClient.functions.invoke("google-login", {
            body: body
        });
        if (error || !data || data.ok !== true) {
            let message = data && data.message;
            if (!message && error && error.context && error.context.json) {
                try {
                    const failed = await error.context.json();
                    message = failed && failed.message;
                } catch (ignored) {
                    message = "";
                }
            }
            showLoginMessage(message || "Could not sign in with Google. Try again.");
            return null;
        }
        return data;
    }

    function finishGoogleResult(result) {
        if (!result) return;
        openHome(result.user || {});
    }

    // Google's popup returns here. The original button stays on the page.
    function onGoogleAccessToken(response) {
        if (!response || response.error || !response.access_token) {
            showLoginMessage("Google sign-in did not finish. Try again.");
            return;
        }
        googleToken = response.access_token;
        showLoginMessage("");
        sendGoogleToken().then(finishGoogleResult);
    }

    // Google sends the browser back to this same page. No second window.
    function continueReturnedGoogleLogin() {
        const returned = new URLSearchParams(window.location.hash.replace(/^#/, ""));
        const accessToken = returned.get("access_token");
        const returnedError = returned.get("error");
        if (!accessToken && !returnedError) return;
        history.replaceState(null, "", window.location.pathname + window.location.search);
        if (!accessToken) {
            showLoginMessage("Google sign-in did not finish. Try again.");
            return;
        }
        onGoogleAccessToken({ access_token: accessToken });
    }

    function startGoogleButton() {
        const button = document.getElementById("google-login");
        button.addEventListener("click", function (event) {
            event.preventDefault();
            const redirectUri = window.location.origin + window.location.pathname;
            const login = new URL("https://accounts.google.com/o/oauth2/v2/auth");
            login.searchParams.set("client_id", GOOGLE_CLIENT_ID);
            login.searchParams.set("redirect_uri", redirectUri);
            login.searchParams.set("response_type", "token");
            login.searchParams.set("scope", "openid email profile");
            login.searchParams.set("prompt", "select_account");
            login.searchParams.set("include_granted_scopes", "true");
            window.open(login.toString(), "_self");
        });
    }

    setLogin();
    setToggleVisible();
    startGoogleButton();
    const pendingError = sessionStorage.getItem("ctfly-login-error");
    if (pendingError) {
        sessionStorage.removeItem("ctfly-login-error");
        showLoginMessage(pendingError);
    }
    continueReturnedGoogleLogin();
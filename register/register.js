// Project connection. These are the existing CTFLY values, not blank placeholders.
const SUPABASE_URL = "https://mwoaaoggnqefmnnywall.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_63-OWhdwJ7YlbwmtMs-0Ug_Ptzc1how";
const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Everything typed so far. Nothing is saved until Create Account.
const draft = {
    username: "",
    email: "",
    firstName: "",
    lastName: "",
    phone: "",
    password: "",
    confirmPassword: ""
};

const steps = [
    {
        title: "Create Your Account",
        subtitle: "Pick a username and enter your email to get started."
    },
    {
        title: "Tell Us About You",
        subtitle: "Just a few details so we know who you are."
    },
    {
        title: "Secure Your Account",
        subtitle: "Choose a strong password to protect your space."
    },
    {
        title: "Verify Your Email",
        subtitle: ""
    }
];

// The Edge Function creates and emails the code. This page never sees the code.
async function sendVerificationCode(email) {
    const { data, error } = await supabaseClient.functions.invoke("send-verification-code", {
        body: { email: email }
    });
    if (error || !data || data.ok !== true) {
        return {
            ok: false,
            message: (data && data.message) || "Could not send the code. Try again."
        };
    }
    return { ok: true };
}

// Checks the code stored for this email. A wrong or expired code stays rejected.
async function verifyCode(email, code) {
    const { data, error } = await supabaseClient.rpc("verify_email_code", {
        p_email: email,
        p_code: code
    });
    if (error) return { ok: false, message: "Could not check the code. Try again." };
    const result = typeof data === "string" ? JSON.parse(data) : data;
    if (!result || result.ok !== true) {
        return { ok: false, message: (result && result.message) || "That code is wrong or expired." };
    }
    return { ok: true };
}

function setToggleVisible(inputId, buttonId, iconId) {
    const password = document.getElementById(inputId);
    const togglePassword = document.getElementById(buttonId);
    const icon = document.getElementById(iconId);

    togglePassword.addEventListener("click", function () {
        if (password.type === "password") {
            password.type = "text";
            icon.src = "../Image/Hidden Eye Icons.png";
            togglePassword.title = "Hide password";
        } else {
            password.type = "password";
            icon.src = "../Image/Visible Eye Icons.png";
            togglePassword.title = "Show password";
        }
    });
}

function setRegister() {
    const form = document.getElementById("register-form");
    const message = document.getElementById("form-message");
    const back = document.getElementById("back-step");
    const next = document.getElementById("next-step");
    const actions = document.getElementById("step-actions");
    const title = document.getElementById("step-title");
    const subtitle = document.getElementById("step-subtitle");
    const count = document.getElementById("step-count");
    const successDialog = document.getElementById("success-dialog");
    const codeBoxes = Array.from(document.querySelectorAll(".code-box"));
    const resend = document.getElementById("resend-code");
    let current = 1;
    let finished = false;
    let cooldownTimer = null;

    const fields = {
        username: document.getElementById("username"),
        email: document.getElementById("email"),
        firstName: document.getElementById("first-name"),
        lastName: document.getElementById("last-name"),
        phone: document.getElementById("phone-num"),
        password: document.getElementById("password"),
        confirmPassword: document.getElementById("confirm-password")
    };

    function replay(element) {
        element.classList.remove("rise-in");
        void element.offsetWidth;
        element.classList.add("rise-in");
    }

    function clearErrors() {
        document.querySelectorAll(".field-error").forEach(function (error) {
            error.textContent = "";
        });
        message.textContent = "";
    }

    function setError(id, text) {
        document.getElementById(id).textContent = text;
    }

    function readDraft() {
        draft.username = fields.username.value.trim();
        draft.email = fields.email.value.trim();
        draft.firstName = fields.firstName.value.trim();
        draft.lastName = fields.lastName.value.trim();
        draft.phone = fields.phone.value.trim();
        draft.password = fields.password.value;
        draft.confirmPassword = fields.confirmPassword.value;
    }

    function writeDraft() {
        fields.username.value = draft.username;
        fields.email.value = draft.email;
        fields.firstName.value = draft.firstName;
        fields.lastName.value = draft.lastName;
        fields.phone.value = draft.phone;
        fields.password.value = draft.password;
        fields.confirmPassword.value = draft.confirmPassword;
    }

    function showStep(step) {
        current = step;
        clearErrors();
        title.textContent = steps[step - 1].title;
        subtitle.textContent = step === 4
            ? "Sending a 6-digit code to " + draft.email + "."
            : steps[step - 1].subtitle;
        count.textContent = "Step " + step + " of 4";

        document.querySelectorAll("[data-step-panel]").forEach(function (panel) {
            const on = Number(panel.dataset.stepPanel) === step;
            panel.hidden = !on;
            panel.classList.remove("rise-in");
            if (on) {
                void panel.offsetWidth;
                panel.classList.add("rise-in");
            }
        });
        document.querySelectorAll("[data-step-marker]").forEach(function (marker) {
            const number = Number(marker.dataset.stepMarker);
            const done = finished || number < step;
            const active = !finished && number === step;
            marker.classList.toggle("active", active);
            marker.classList.toggle("inactive", !active);
            marker.classList.toggle("done", done);
            marker.querySelector(".step-num").textContent = done ? "✓" : String(number);
        });

        replay(document.querySelector(".panel-header"));
        if (step < 4) replay(actions);
        back.hidden = step === 1 || step === 4;
        actions.hidden = step === 4;
        next.textContent = step === 3 ? "Create Account" : "Next";
        writeDraft();

        const first = form.querySelector("[data-step-panel=\"" + step + "\"] input");
        if (first) first.focus();
    }

    function validateStep(step) {
        readDraft();
        let ok = true;

        if (step === 1) {
            if (!draft.username) {
                setError("username-error", "Enter a username.");
                ok = false;
            } else if (!/^[A-Za-z0-9_]{3,30}$/.test(draft.username)) {
                setError("username-error", "Use 3 to 30 letters, numbers, or underscores.");
                ok = false;
            }
            if (!draft.email) {
                setError("email-error", "Enter an email address.");
                ok = false;
            } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email)) {
                setError("email-error", "Enter a valid email address.");
                ok = false;
            }
        }

        if (step === 2) {
            if (!draft.firstName) {
                setError("first-name-error", "Enter your first name.");
                ok = false;
            }
            if (!draft.lastName) {
                setError("last-name-error", "Enter your last name.");
                ok = false;
            }
            const digits = draft.phone.replace(/\D/g, "");
            if (!draft.phone) {
                setError("phone-error", "Enter your phone number.");
                ok = false;
            } else if (digits.length < 8 || digits.length > 15) {
                setError("phone-error", "Enter a valid phone number.");
                ok = false;
            }
        }

        if (step === 3) {
            if (draft.password.length < 8) {
                setError("password-error", "Password must be at least 8 characters.");
                ok = false;
            }
            if (!draft.confirmPassword) {
                setError("confirm-error", "Confirm your password.");
                ok = false;
            } else if (draft.password !== draft.confirmPassword) {
                setError("confirm-error", "Passwords do not match.");
                ok = false;
            }
        }

        return ok;
    }

    // Read-only check. The row is not created here.
    async function accountIsFree() {
        const { data, error } = await supabaseClient.rpc("account_available", {
            p_username: draft.username,
            p_email: draft.email
        });
        if (error) {
            message.textContent = error.message;
            return false;
        }
        const result = typeof data === "string" ? JSON.parse(data) : data;
        if (result.same_account_unverified) return "verify";
        if (result.username_taken) setError("username-error", "That username is already taken.");
        if (result.email_taken) setError("email-error", result.email_message || "This email is already registered.");
        return !result.username_taken && !result.email_taken;
    }

    async function createAccount() {
        const fullName = (draft.lastName + " " + draft.firstName).trim();
        const { error } = await supabaseClient.rpc("Registration", {
            p_username: draft.username,
            p_email: draft.email,
            p_full_name: fullName,
            p_phone: draft.phone,
            p_password: draft.password
        });
        if (error) {
            message.textContent = error.message;
            return false;
        }
        return true;
    }

    function startCooldown() {
        let seconds = 60;
        resend.disabled = true;
        resend.textContent = "Resend code (" + seconds + "s)";
        clearInterval(cooldownTimer);
        cooldownTimer = setInterval(function () {
            seconds -= 1;
            if (seconds <= 0) {
                clearInterval(cooldownTimer);
                resend.disabled = false;
                resend.textContent = "Resend code";
                return;
            }
            resend.textContent = "Resend code (" + seconds + "s)";
        }, 1000);
    }

    function fillCode(text) {
        const digits = text.replace(/\D/g, "").slice(0, 6).split("");
        codeBoxes.forEach(function (box, index) {
            box.value = digits[index] || "";
        });
        const target = codeBoxes[Math.min(digits.length, 5)];
        if (target) target.focus();
    }

    codeBoxes.forEach(function (box, index) {
        box.addEventListener("input", function () {
            box.value = box.value.replace(/\D/g, "").slice(-1);
            if (box.value && codeBoxes[index + 1]) codeBoxes[index + 1].focus();
        });
        box.addEventListener("keydown", function (event) {
            if (event.key === "Backspace" && !box.value && codeBoxes[index - 1]) {
                codeBoxes[index - 1].focus();
            }
        });
        box.addEventListener("paste", function (event) {
            event.preventDefault();
            fillCode(event.clipboardData.getData("text"));
        });
    });

    back.addEventListener("click", function () {
        if (current > 1 && current < 4) showStep(current - 1);
    });

    async function deliverCode() {
        codeBoxes.forEach(function (box) { box.value = ""; });
        const sent = await sendVerificationCode(draft.email);
        if (!sent.ok) {
            subtitle.textContent = "The email could not be sent.";
            setError("code-error", sent.message);
            resend.disabled = false;
            resend.textContent = "Resend code";
            return;
        }
        subtitle.textContent = "We sent a 6-digit code to " + draft.email + ".";
        startCooldown();
    }

    form.addEventListener("submit", async function (event) {
        event.preventDefault();
        clearErrors();
        if (current > 3 || !validateStep(current)) return;

        next.disabled = true;
        if (current === 1) {
            const available = await accountIsFree();
            next.disabled = false;
            if (available === "verify") {
                showStep(4);
                await deliverCode();
                return;
            }
            if (!available) return;
        }
        if (current === 3) {
            const saved = await createAccount();
            next.disabled = false;
            if (!saved) return;
            showStep(4);
            await deliverCode();
            return;
        }
        next.disabled = false;
        showStep(current + 1);
    });

    document.getElementById("verify-step").addEventListener("click", async function () {
        const code = codeBoxes.map(function (box) { return box.value; }).join("");
        setError("code-error", "");
        if (code.length !== 6) {
            setError("code-error", "Enter the 6-digit code.");
            return;
        }
        const result = await verifyCode(draft.email, code);
        if (!result.ok) {
            setError("code-error", result.message);
            return;
        }
        finished = true;
        form.querySelector("[data-step-panel=\"4\"]").hidden = true;
        actions.hidden = true;
        successDialog.showModal();
        document.querySelectorAll("[data-step-marker]").forEach(function (marker) {
            marker.classList.remove("active");
            marker.classList.add("inactive", "done");
            marker.querySelector(".step-num").textContent = "✓";
        });
    });

    successDialog.addEventListener("cancel", function (event) {
        event.preventDefault();
    });

    document.getElementById("confirm-success").addEventListener("click", function () {
        window.location.href = "../login/login.html";
    });

    resend.addEventListener("click", async function () {
        if (resend.disabled) return;
        resend.disabled = true;
        setError("code-error", "");
        await deliverCode();
        codeBoxes[0].focus();
    });

    showStep(1);
}

setToggleVisible("password", "togglePassword", "eye-icon");
setToggleVisible("confirm-password", "toggleConfirm", "eye-icon-confirm");
setRegister();

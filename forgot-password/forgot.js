// Same project connection as login and register. The code itself stays on the server.
const SUPABASE_URL = "https://mwoaaoggnqefmnnywall.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_63-OWhdwJ7YlbwmtMs-0Ug_Ptzc1how";
const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const request = document.getElementById("request");
const reset = document.getElementById("reset");
const passwordSection = document.getElementById("password");
const done = document.getElementById("done");
const form = document.getElementById("reset-form");
const codeForm = document.getElementById("code-form");
const passwordForm = document.getElementById("password-form");
const email = document.getElementById("email");
const error = document.getElementById("error");
const resetError = document.getElementById("reset-error");
const passwordError = document.getElementById("password-error");
const submit = document.getElementById("submit");
const checkCode = document.getElementById("check-code");
const update = document.getElementById("update");
const resend = document.getElementById("resend");
const newPassword = document.getElementById("new-password");
const confirmPassword = document.getElementById("confirm-password");
const codeBoxes = Array.from(document.querySelectorAll(".code-box"));

const RESEND_SECONDS = 60;
let timer;
let sentEmail = "";
let acceptedCode = "";

function showError(message) {
  error.textContent = message;
  email.setAttribute("aria-invalid", message ? "true" : "false");
}

function showResetError(message) {
  resetError.textContent = message || "";
}

function showPasswordError(message) {
  passwordError.textContent = message || "";
}

function startCountdown() {
  let left = RESEND_SECONDS;
  resend.disabled = true;
  resend.textContent = "Resend code in " + left + "s";
  clearInterval(timer);
  timer = setInterval(function () {
    left--;
    if (left <= 0) {
      clearInterval(timer);
      resend.disabled = false;
      resend.textContent = "Resend code";
    } else {
      resend.textContent = "Resend code in " + left + "s";
    }
  }, 1000);
}

function showReset() {
  request.hidden = true;
  passwordSection.hidden = true;
  done.hidden = true;
  reset.hidden = false;
  codeBoxes[0].focus();
}

function fillCode(text) {
  const digits = text.replace(/\D/g, "").slice(0, 6).split("");
  codeBoxes.forEach(function (box, index) {
    box.value = digits[index] || "";
  });
  const target = codeBoxes[Math.min(digits.length, 5)];
  if (target) target.focus();
}

async function sendRecoveryCode(address) {
  const { data, error: invokeError } = await supabaseClient.functions.invoke("send-recovery-code", {
    body: { email: address }
  });
  if (invokeError || !data || data.ok !== true) {
    return {
      ok: false,
      message: (data && data.message) || "Could not send the code. Try again."
    };
  }
  return { ok: true };
}

async function checkRecoveryCode(address, code) {
  const { data, error: rpcError } = await supabaseClient.rpc("check_recovery_code", {
    p_email: address,
    p_code: code
  });
  if (rpcError) {
    return { ok: false, message: "Could not check the code. Try again." };
  }
  const result = typeof data === "string" ? JSON.parse(data) : data;
  if (!result || result.ok !== true) {
    return { ok: false, message: (result && result.message) || "That code is wrong or expired." };
  }
  return { ok: true };
}

async function saveNewPassword(address, code, password) {
  const { data, error: rpcError } = await supabaseClient.rpc("reset_password_with_code", {
    p_email: address,
    p_code: code,
    p_password: password
  });
  if (rpcError) {
    return { ok: false, message: "Could not update the password. Try again." };
  }
  const result = typeof data === "string" ? JSON.parse(data) : data;
  if (!result || result.ok !== true) {
    return { ok: false, message: (result && result.message) || "That code is wrong or expired." };
  }
  return { ok: true };
}

email.addEventListener("input", function () {
  showError("");
});

form.addEventListener("submit", async function (event) {
  event.preventDefault();
  const address = email.value.trim().toLowerCase();

  if (!address) {
    showError("Please enter your email address.");
    return email.focus();
  }
  if (!email.checkValidity()) {
    showError("That doesn't look like a valid email address.");
    return email.focus();
  }

  submit.disabled = true;
  submit.innerHTML = '<span class="spinner"></span> Sending code...';
  const sent = await sendRecoveryCode(address);
  submit.disabled = false;
  submit.textContent = "Send recovery code";

  if (!sent.ok) {
    showError(sent.message);
    return email.focus();
  }

  sentEmail = address;
  showResetError("");
  showReset();
  startCountdown();
});

codeBoxes.forEach(function (box, index) {
  box.addEventListener("input", function () {
    box.value = box.value.replace(/\D/g, "").slice(-1);
    showResetError("");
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

codeForm.addEventListener("submit", async function (event) {
  event.preventDefault();
  const code = codeBoxes.map(function (box) { return box.value; }).join("");
  showResetError("");

  if (code.length !== 6) {
    showResetError("Enter the 6-digit code.");
    return codeBoxes[0].focus();
  }

  checkCode.disabled = true;
  checkCode.innerHTML = '<span class="spinner"></span>';
  const checked = await checkRecoveryCode(sentEmail, code);
  checkCode.disabled = false;
  checkCode.textContent = "Continue";

  if (!checked.ok) {
    showResetError(checked.message);
    return codeBoxes[0].focus();
  }

  acceptedCode = code;
  showPasswordError("");
  reset.hidden = true;
  passwordSection.hidden = false;
  newPassword.focus();
});

passwordForm.addEventListener("submit", async function (event) {
  event.preventDefault();
  showPasswordError("");

  if (newPassword.value.length < 8) {
    showPasswordError("Password must be at least 8 characters.");
    return newPassword.focus();
  }
  if (newPassword.value !== confirmPassword.value) {
    showPasswordError("Those passwords do not match.");
    return confirmPassword.focus();
  }

  update.disabled = true;
  update.innerHTML = '<span class="spinner"></span> Updating...';
  const saved = await saveNewPassword(sentEmail, acceptedCode, newPassword.value);
  update.disabled = false;
  update.textContent = "Update password";

  if (!saved.ok) {
    showPasswordError(saved.message);
    return;
  }

  acceptedCode = "";
  newPassword.value = "";
  confirmPassword.value = "";
  passwordSection.hidden = true;
  done.hidden = false;
});

resend.addEventListener("click", async function () {
  if (resend.disabled || !sentEmail) return;
  resend.disabled = true;
  showResetError("");
  const sent = await sendRecoveryCode(sentEmail);
  if (!sent.ok) {
    resend.disabled = false;
    resend.textContent = "Resend code";
    showResetError(sent.message);
    return;
  }
  codeBoxes.forEach(function (box) { box.value = ""; });
  startCountdown();
  codeBoxes[0].focus();
});

document.getElementById("again").addEventListener("click", function () {
  clearInterval(timer);
  acceptedCode = "";
  reset.hidden = true;
  passwordSection.hidden = true;
  request.hidden = false;
  showError("");
  email.focus();
});

document.querySelectorAll(".toggle-btn").forEach(function (btn) {
  btn.addEventListener("click", function () {
    const input = document.getElementById(btn.dataset.target);
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    btn.setAttribute("aria-label", show ? "Hide password" : "Show password");
    btn.title = show ? "Hide password" : "Show password";
  });
});

function setToggleVisible(){
        const newPassword = document.getElementById("new-password");
        const toggleNewPassword = document.getElementById("toggleNewPassword");
        const confirmPassword = document.getElementById("confirm-password");
        const toggleConfirmPassword = document.getElementById("toggleConfirmPassword");
        const icon1 = document.getElementById("eye-icon1");
        const icon2 = document.getElementById("eye-icon2");



        toggleNewPassword.addEventListener("click", function() {

            if (newPassword.type === "password") {
                newPassword.type = "text";
                icon1.src = "../Image/Hidden Eye Icons.png";
                toggleNewPassword.title = "Hide password";
            } else {
                newPassword.type = "password";
                icon1.src = "../Image/Visible Eye Icons.png";
                toggleNewPassword.title = "Show password"
            }

        });

        toggleConfirmPassword.addEventListener("click", function() {

            if (confirmPassword.type === "password") {
                confirmPassword.type = "text";
                icon2.src = "../Image/Hidden Eye Icons.png";
                toggleConfirmPassword.title = "Hide password";
            } else {
                confirmPassword.type = "password";
                icon2.src = "../Image/Visible Eye Icons.png";
                toggleConfirmPassword.title = "Show password"
            }

        });
    }

setToggleVisible();
  


import "jsr:@supabase/functions-js/edge-runtime.d.ts";

// Sends the 6-digit recovery code. The browser never receives the code.
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: { ok: boolean; message?: string }, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function projectUrl() {
  return (Deno.env.get("SUPABASE_URL") ?? "").replace(/\/$/, "");
}

async function callDatabase(name: string, args: Record<string, string>) {
  const response = await fetch(`${projectUrl()}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: {
      apikey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(args),
  });
  const text = await response.text();
  return { ok: response.ok, text };
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return json({ ok: false, message: "Could not send the code. Try again." }, 405);
  }

  let email = "";
  try {
    const body = await request.json();
    email = String(body.email ?? "").trim().toLowerCase();
  } catch {
    return json({ ok: false, message: "Enter an email address." });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ ok: false, message: "Enter a valid email address." });
  }

  const apiKey = Deno.env.get("RESEND_API_KEY");
  if (!apiKey) {
    return json({
      ok: false,
      message: "The recovery email is not set up yet. Try again after it is connected.",
    });
  }

  const issued = await callDatabase("issue_recovery_code", { p_email: email });
  if (!issued.ok) {
    let message = "Could not send the code. Try again.";
    try {
      const parsed = JSON.parse(issued.text);
      if (typeof parsed.message === "string" && parsed.message) message = parsed.message;
    } catch {
      // Keep the generic message.
    }
    // Never tell the page that this address uses Google.
    if (message.toLowerCase().includes("google")) return json({ ok: true });
    return json({ ok: false, message });
  }

  const code = JSON.parse(issued.text);
  // null means no active account. Still report success so the address is not confirmed.
  if (typeof code !== "string") return json({ ok: true });

  const from = Deno.env.get("RESEND_FROM") || "CTFLY <onboarding@resend.dev>";
  const mail = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [email],
      subject: "Your CTFLY recovery code",
      text: `Your CTFLY password recovery code is ${code}. It expires in 10 minutes. If you did not ask for this, you can ignore this email.`,
      html: `<p style="font-family:Arial,sans-serif;font-size:16px;">Your CTFLY password recovery code is</p><p style="font-family:Arial,sans-serif;font-size:40px;font-weight:700;letter-spacing:8px;margin:16px 0;">${code}</p><p style="font-family:Arial,sans-serif;font-size:16px;">It expires in 10 minutes. If you did not ask for this, you can ignore this email.</p>`,
    }),
  });

  if (!mail.ok) {
    await callDatabase("clear_recovery_code", { p_email: email });
    let message = "The email could not be sent. Try again.";
    try {
      const parsed = await mail.json();
      if (typeof parsed.message === "string" && !parsed.message.includes(code)) {
        message = parsed.message;
      }
    } catch {
      // Keep the generic message.
    }
    return json({ ok: false, message });
  }

  return json({ ok: true });
});

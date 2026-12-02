import "jsr:@supabase/functions-js/edge-runtime.d.ts";

// Checks the Google ID token with Google, then writes public."User".
// verify_jwt is off because this site does not use auth.users.
// The Google token is the proof. A made-up email in the body is ignored.
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function projectUrl() {
  return (Deno.env.get("SUPABASE_URL") ?? "").replace(/\/$/, "");
}

async function callDatabase(name: string, args: Record<string, unknown>) {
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

function databaseMessage(text: string) {
  try {
    const parsed = JSON.parse(text);
    if (typeof parsed.message === "string" && parsed.message) return parsed.message;
  } catch {
    // The body was not the usual error object.
  }
  return "Could not sign in with Google. Try again.";
}

// The client ID is public. The secret overrides it when one is set.
const GOOGLE_CLIENT_ID = "718694511617-st6vpsp4lokv4kn1rd4tp0l32tkekql2.apps.googleusercontent.com";

function expectedClientId() {
  return Deno.env.get("GOOGLE_CLIENT_ID") || GOOGLE_CLIENT_ID;
}

// Confirms the access token with Google. The email in the request body is ignored.
async function googleProfileFromAccessToken(accessToken: string) {
  const clientId = expectedClientId();
  const info = await fetch(
    "https://oauth2.googleapis.com/tokeninfo?access_token=" + encodeURIComponent(accessToken),
  );
  if (!info.ok) {
    return { ok: false as const, message: "Google sign-in did not finish. Try again." };
  }

  const token = await info.json();
  const aud = String(token.aud ?? "");
  const azp = String(token.azp ?? "");
  if (aud !== clientId && azp !== clientId) {
    return { ok: false as const, message: "Google sign-in did not finish. Try again." };
  }

  let email = String(token.email ?? "");
  let sub = String(token.sub ?? "");
  let verified = token.email_verified === true || token.email_verified === "true";
  let name = "";
  const user = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: { Authorization: "Bearer " + accessToken },
  });
  if (user.ok) {
    const profile = await user.json();
    name = String(profile.name ?? "");
    if (!email) email = String(profile.email ?? "");
    if (!sub) sub = String(profile.sub ?? "");
    if (profile.email_verified === true || profile.email_verified === "true") verified = true;
  }

  if (!verified || !email || !sub) {
    return { ok: false as const, message: "Google has not verified this email." };
  }

  return { ok: true as const, email, sub, name };
}

// Google confirms the email, the subject id, and that this app's client id was the audience.
async function googleProfile(idToken: string) {
  const clientId = expectedClientId();
  if (!clientId) {
    return { ok: false as const, message: "Google sign-in is not configured yet." };
  }

  const response = await fetch(
    "https://oauth2.googleapis.com/tokeninfo?id_token=" + encodeURIComponent(idToken),
  );
  if (!response.ok) {
    return { ok: false as const, message: "Google sign-in did not finish. Try again." };
  }

  const profile = await response.json();
  const issuer = String(profile.iss ?? "");
  const verified = profile.email_verified === true || profile.email_verified === "true";
  const audienceOk = profile.aud === clientId;
  const issuerOk = issuer === "accounts.google.com" || issuer === "https://accounts.google.com";

  if (!audienceOk || !issuerOk || !verified || !profile.email || !profile.sub) {
    return { ok: false as const, message: "Google has not verified this email." };
  }

  return {
    ok: true as const,
    email: String(profile.email),
    sub: String(profile.sub),
    name: String(profile.name ?? ""),
  };
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return json({ ok: false, message: "Could not sign in with Google. Try again." }, 405);
  }

  try {
    const body = await request.json();
    const accessToken = String(body.access_token ?? "");
    const idToken = String(body.id_token ?? body.credential ?? "");
    if (!accessToken && !idToken) {
      return json({ ok: false, message: "Google sign-in did not finish. Try again." });
    }

    const profile = accessToken
      ? await googleProfileFromAccessToken(accessToken)
      : await googleProfile(idToken);
    if (!profile.ok) return json({ ok: false, message: profile.message });

    const loggedIn = await callDatabase("LoginWithGoogle", {
      email: profile.email,
      google_id: profile.sub,
      email_verified: true,
      full_name: profile.name,
    });
    if (!loggedIn.ok) return json({ ok: false, message: databaseMessage(loggedIn.text) });

    let account = JSON.parse(loggedIn.text);
    const username = String(body.username ?? "").trim();
    const phone = String(body.phone ?? "").trim();
    if (account.needs_profile_completion && (username || phone)) {
      const finished = await callDatabase("CompleteGoogleProfile", {
        google_id: profile.sub,
        username,
        phone,
      });
      if (!finished.ok) return json({ ok: false, message: databaseMessage(finished.text) });
      account = JSON.parse(finished.text);
    }

    return json({ ok: true, ...account });
  } catch {
    return json({ ok: false, message: "Could not sign in with Google. Try again." });
  }
});

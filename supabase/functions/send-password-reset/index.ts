import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const ALLOWED_REDIRECTS = new Set([
  "https://consultoriohc.com/restablecer",
  "http://localhost:5173/restablecer",
  "http://127.0.0.1:5173/restablecer",
]);

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function senderAddress() {
  return (
    Deno.env.get("RESEND_FROM_EMAIL") ||
    "Historia Clínica <onboarding@resend.dev>"
  )
    .trim()
    .replace(/\.+$/, "");
}

function bytesToBase64(bytes: Uint8Array) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

async function emailLogo() {
  const res = await fetch("https://consultoriohc.com/brand/logo-email.png");
  if (!res.ok) return null;
  return bytesToBase64(new Uint8Array(await res.arrayBuffer()));
}

function emailHtml(resetUrl: string, hasLogo: boolean) {
  const href = escapeHtml(resetUrl);
  const logoSrc = hasLogo
    ? "cid:brand-logo"
    : "https://consultoriohc.com/brand/logo-email.png";
  return `<!DOCTYPE html>
<html>
<body style="margin:0;background:#f4f1ea;font-family:Segoe UI,Arial,sans-serif;">
  <div style="max-width:560px;margin:24px auto;background:#fffcf7;border:1px solid #dfe6e3;border-radius:16px;overflow:hidden;">
    <div style="background:#16343a;padding:18px 28px 16px;text-align:center;">
      <img src="${logoSrc}" width="92" alt="Antú Bastos, pediatra" style="display:block;width:92px;height:auto;margin:0 auto;border:0;" />
    </div>
    <div style="padding:28px;">
      <p style="margin:0 0 6px;color:#1b6b6a;font-size:13px;font-weight:700;">Consultorio virtual</p>
      <h1 style="margin:0 0 12px;color:#16343a;font-size:24px;">Restablecé tu contraseña</h1>
      <p style="margin:0 0 20px;color:#5c7176;font-size:15px;line-height:1.5;">Recibimos un pedido para cambiar la contraseña de tu cuenta. Elegí una nueva desde el botón. Si no fuiste vos, podés ignorar este mensaje: la contraseña actual sigue igual.</p>
      <p style="margin:0 0 8px;">
        <a href="${href}" style="display:inline-block;background:#1b6b6a;color:#fffcf7;text-decoration:none;font-size:15px;font-weight:700;padding:12px 18px;border-radius:12px;">Elegir una contraseña nueva</a>
      </p>
      <p style="margin:24px 0 0;color:#5c7176;font-size:12px;">Este mensaje se generó automáticamente para restablecer la contraseña.</p>
    </div>
  </div>
</body>
</html>`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const resendKey = Deno.env.get("RESEND_API_KEY");
    if (!resendKey) {
      return json({ error: "No se pudo enviar el correo." }, 500);
    }

    const body = (await req.json().catch(() => ({}))) as {
      identifier?: string;
      redirectTo?: string;
    };
    const identifier = body.identifier?.trim() ?? "";
    if (!identifier) return json({ error: "Escribí tu usuario o correo." }, 400);

    const redirectTo = ALLOWED_REDIRECTS.has(body.redirectTo ?? "")
      ? body.redirectTo!
      : "https://consultoriohc.com/restablecer";

    const admin = createClient(supabaseUrl, serviceKey);
    let email = identifier;
    if (!identifier.includes("@")) {
      const { data, error } = await admin.rpc("email_for_login", {
        p_identifier: identifier,
      });
      if (error) return json({ error: "No se pudo enviar el correo." }, 500);
      if (!data) return json({ ok: true });
      email = String(data);
    }

    const { data: linkData, error: linkError } = await admin.auth.admin.generateLink({
      type: "recovery",
      email,
      options: { redirectTo },
    });
    if (linkError || !linkData?.properties?.action_link) {
      const message = (linkError?.message ?? "").toLowerCase();
      if (message.includes("rate") || message.includes("only request")) {
        return json({ error: "Esperá un momento antes de pedir otro correo." }, 429);
      }
      return json({ ok: true });
    }

    const logo = await emailLogo();
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: senderAddress(),
        to: [email],
        subject: "Restablecé tu contraseña",
        html: emailHtml(linkData.properties.action_link, Boolean(logo)),
        attachments: logo
          ? [
              {
                filename: "logo.png",
                content: logo,
                content_type: "image/png",
                content_id: "brand-logo",
              },
            ]
          : undefined,
      }),
    });

    if (!res.ok) {
      return json({ error: "No se pudo enviar el correo." }, 500);
    }
    return json({ ok: true });
  } catch {
    return json({ error: "No se pudo enviar el correo." }, 500);
  }
});

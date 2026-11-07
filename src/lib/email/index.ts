import "server-only";

import { env } from "@/lib/env";

export type SendMagicLinkOptions = {
  to: string;
  magicLinkUrl: string;
};

export async function sendMagicLinkEmail({
  to,
  magicLinkUrl,
}: SendMagicLinkOptions): Promise<{ success: boolean; error?: string }> {
  const from = env.EMAIL_FROM || "Zafe <no-reply@zafe.app>";
  const subject = "Tu enlace de ingreso a Zafe";
  const html = `
    <div style="font-family: sans-serif; max-width: 500px; margin: 0 auto; padding: 24px;">
      <h2 style="color: #1a1a1a;">Ingreso a Zafe</h2>
      <p style="color: #4a4a4a; font-size: 16px; line-height: 1.5;">
        Hacé clic en el siguiente botón para entrar a tu cuenta. Este enlace caduca en 15 minutos y puede usarse una sola vez.
      </p>
      <div style="margin: 32px 0;">
        <a href="${magicLinkUrl}" style="background-color: #2e7d32; color: #ffffff; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: bold; display: inline-block;">
          Entrar a Zafe
        </a>
      </div>
      <p style="color: #888888; font-size: 14px;">
        Si no solicitaste este enlace, podés ignorar este correo con tranquilidad.
      </p>
    </div>
  `;

  if (env.RESEND_API_KEY) {
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: [to],
          subject,
          html,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error("email.resend.failed", { status: response.status, errorText });
        return { success: false, error: "Failed to send email via Resend" };
      }

      return { success: true };
    } catch (error) {
      console.error("email.resend.exception", error);
      return { success: false, error: (error as Error).message };
    }
  }

  console.info(`[email] Magic link for ${to}: ${magicLinkUrl}`);
  return { success: true };
}


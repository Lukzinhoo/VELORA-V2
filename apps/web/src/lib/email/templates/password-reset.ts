import "server-only";

import { EMAIL_CONFIG } from "../config";

import {
  createPasswordResetLink,
  escapeHtml,
} from "../security";

import { EmailError } from "../errors";

import type {
  EmailTemplate,
  PasswordResetEmailInput,
} from "../types";

import {
  renderEmailLayout,
} from "./layout";

export function renderPasswordResetEmail(
  input: PasswordResetEmailInput
): EmailTemplate {

  const expiresAt = input.expiresAt;

  if (
    !(expiresAt instanceof Date) ||
    !Number.isFinite(expiresAt.getTime()) ||
    expiresAt.getTime() <= Date.now()
  ) {

    throw new EmailError(
      "EMAIL_INVALID_LINK",
      "Link de recuperacao expirado."
    );
  }

  const remainingMinutes = Math.max(
    1,
    Math.ceil(
      (expiresAt.getTime() - Date.now()) / 60000
    )
  );

  if (remainingMinutes > 30) {

    throw new EmailError(
      "EMAIL_INVALID_LINK",
      "Validade de recuperacao invalida."
    );
  }

  const link = createPasswordResetLink(
    input.token
  );

  const safeLink = escapeHtml(link);

  const colors = EMAIL_CONFIG.colors;

  const subject =
    "Redefina sua senha | VELORA";

  const body = `
    <h1 style="
      margin:0 0 24px;
      text-align:center;
      font-size:26px;
      color:${colors.foreground};
    ">
      Redefina sua senha
    </h1>

    <p style="
      color:${colors.foreground};
      font-size:15px;
      line-height:1.7;
    ">
      Olá!
    </p>

    <p style="
      color:#B8C5BD;
      font-size:15px;
      line-height:1.7;
    ">
      Recebemos uma solicitação para
      redefinir a senha da sua conta VELORA.
    </p>

    <p style="
      color:#B8C5BD;
      font-size:15px;
      line-height:1.7;
    ">
      Para criar uma nova senha,
      utilize o botão abaixo.
    </p>

    <table role="presentation"
      width="100%"
      cellspacing="0"
      cellpadding="0">

      <tr>
        <td align="center"
          style="padding:20px 0;">

          <a href="${safeLink}"
            rel="noreferrer noopener"
            style="
              display:inline-block;
              padding:16px 28px;
              background-color:${colors.primary};
              color:${colors.background};
              border-radius:10px;
              font-size:15px;
              font-weight:bold;
              text-decoration:none;
            ">
            Redefinir minha senha
          </a>

        </td>
      </tr>

    </table>

    <p style="
      color:${colors.primary};
      font-size:13px;
      text-align:center;
    ">
      Este link expira em até
      ${remainingMinutes} minuto(s).
    </p>

    <hr style="
      border:0;
      border-top:1px solid ${colors.border};
      margin:24px 0;
    ">

    <p style="
      color:${colors.muted};
      font-size:13px;
      line-height:1.7;
    ">
      Se você não solicitou essa alteração,
      ignore este e-mail. Sua senha
      permanecerá inalterada.
    </p>

    <p style="
      color:${colors.muted};
      font-size:12px;
      line-height:1.7;
      overflow-wrap:anywhere;
      word-break:break-all;
    ">
      Se o botão não funcionar, copie
      e cole este endereço no navegador:
      <br>
      ${safeLink}
    </p>
  `;

  const html = renderEmailLayout({
    title: subject,

    preheader:
      "Crie uma nova senha para sua conta VELORA.",

    body,
  });

  const text = [
    "VELORA",
    EMAIL_CONFIG.slogan,
    "",
    "Redefina sua senha",
    "",
    "Recebemos uma solicitação para",
    "redefinir a senha da sua conta.",
    "",
    "Acesse o link abaixo:",
    link,
    "",
    `Validade: até ${remainingMinutes} minuto(s).`,
    "",
    "Se você não solicitou essa alteração,",
    "ignore este e-mail.",
    "",
    "VELORA — Segurança e privacidade.",
  ].join("\n");

  return {
    subject,
    html,
    text,
  };
}
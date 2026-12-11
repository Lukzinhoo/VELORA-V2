import "server-only";

import { EMAIL_CONFIG } from "../config";
import { escapeHtml } from "../security";

interface EmailLayoutInput {
  title: string;
  preheader: string;
  body: string;
}

export function renderEmailLayout(
  input: EmailLayoutInput
): string {

  const colors = EMAIL_CONFIG.colors;

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport"
    content="width=device-width, initial-scale=1">
  <meta name="referrer" content="no-referrer">
  <title>${escapeHtml(input.title)}</title>
</head>

<body style="
  margin:0;
  padding:0;
  background-color:${colors.background};
  color:${colors.foreground};
  font-family:Arial,Helvetica,sans-serif;
">

  <div style="
    display:none;
    max-height:0;
    overflow:hidden;
    opacity:0;
  ">
    ${escapeHtml(input.preheader)}
  </div>

  <table role="presentation"
    width="100%"
    cellspacing="0"
    cellpadding="0"
    style="background-color:${colors.background};">

    <tr>
      <td align="center"
        style="padding:40px 16px;">

        <table role="presentation"
          width="100%"
          cellspacing="0"
          cellpadding="0"
          style="max-width:560px;">

          <tr>
            <td align="center"
              style="padding:0 0 30px;">

              <div style="
                font-size:34px;
                font-weight:bold;
                color:${colors.primary};
                letter-spacing:5px;
              ">
                VELORA
              </div>

              <p style="
                color:${colors.muted};
                font-size:13px;
                line-height:1.6;
              ">
                ${escapeHtml(EMAIL_CONFIG.slogan)}
              </p>

            </td>
          </tr>

          <tr>
            <td style="
              padding:32px 24px;
              background-color:${colors.surface};
              border:1px solid ${colors.border};
              border-radius:16px;
            ">

              ${input.body}

            </td>
          </tr>

          <tr>
            <td align="center"
              style="
                padding:28px 12px;
                color:${colors.muted};
                font-size:12px;
                line-height:1.8;
              ">

              VELORA — Segurança e privacidade.

              <br>

              Esta é uma mensagem automática.

              <br>

              &copy; ${new Date().getUTCFullYear()}
              VELORA.

            </td>
          </tr>

        </table>

      </td>
    </tr>

  </table>

</body>
</html>`;
}
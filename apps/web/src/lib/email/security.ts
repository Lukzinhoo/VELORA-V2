import "server-only";

import { z } from "zod";

import {
  EMAIL_CONFIG,
  getEmailOrigin,
} from "./config";

import { EmailError } from "./errors";

import type {
  EmailMessage,
} from "./types";

const recipientSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .email();

const tokenPattern =
  /^[A-Za-z0-9_-]{43}$/;

export function escapeHtml(
  value: string
): string {

  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function normalizeRecipient(
  value: string
): string {

  if (
    typeof value !== "string" ||
    /[\r\n\0]/.test(value)
  ) {

    throw new EmailError(
      "EMAIL_INVALID_RECIPIENT",
      "Destinatario invalido."
    );
  }

  const parsed =
    recipientSchema.safeParse(value);

  if (!parsed.success) {

    throw new EmailError(
      "EMAIL_INVALID_RECIPIENT",
      "Destinatario invalido."
    );
  }

  return parsed.data;
}

export function createPasswordResetLink(
  token: string
): string {

  if (
    typeof token !== "string" ||
    !tokenPattern.test(token)
  ) {

    throw new EmailError(
      "EMAIL_INVALID_LINK",
      "Token de recuperacao invalido."
    );
  }

  const origin = getEmailOrigin();

  const url = new URL(
    EMAIL_CONFIG.passwordResetPath,
    origin
  );

  // O fragmento nao e enviado ao servidor
  // na requisicao HTTP inicial.

  url.hash = new URLSearchParams({
    token,
  }).toString();

  return url.toString();
}

export function validateEmailMessage(
  message: EmailMessage
): EmailMessage {

  const to = normalizeRecipient(message.to);

  if (
    typeof message.subject !== "string" ||
    !message.subject.trim() ||
    message.subject.length >
      EMAIL_CONFIG.maxSubjectLength ||
    /[\r\n\0]/.test(message.subject)
  ) {

    throw new EmailError(
      "EMAIL_INVALID_MESSAGE",
      "Assunto de email invalido."
    );
  }

  if (
    typeof message.html !== "string" ||
    !message.html.trim() ||
    Buffer.byteLength(message.html, "utf8") >
      EMAIL_CONFIG.maxHtmlBytes
  ) {

    throw new EmailError(
      "EMAIL_INVALID_MESSAGE",
      "Conteudo HTML invalido."
    );
  }

  if (
    typeof message.text !== "string" ||
    !message.text.trim() ||
    Buffer.byteLength(message.text, "utf8") >
      EMAIL_CONFIG.maxTextBytes
  ) {

    throw new EmailError(
      "EMAIL_INVALID_MESSAGE",
      "Conteudo de texto invalido."
    );
  }

  return {
    to,
    subject: message.subject.trim(),
    html: message.html,
    text: message.text,
  };
}
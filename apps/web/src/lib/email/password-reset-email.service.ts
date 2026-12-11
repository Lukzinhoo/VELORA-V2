import "server-only";

import {
  assertEmailEnvironment,
} from "./config";

import {
  normalizeRecipient,
} from "./security";

import {
  sendEmail,
} from "./email.service";

import {
  renderPasswordResetEmail,
} from "./templates/password-reset";

import type {
  PasswordResetEmailInput,
  EmailDeliveryResult,
} from "./types";

export async function sendPasswordResetEmail(
  input: PasswordResetEmailInput
): Promise<EmailDeliveryResult> {

  assertEmailEnvironment();

  const recipient = normalizeRecipient(
    input.email
  );

  const template =
    renderPasswordResetEmail(input);

  return sendEmail({
    to: recipient,
    subject: template.subject,
    html: template.html,
    text: template.text,
  });
}
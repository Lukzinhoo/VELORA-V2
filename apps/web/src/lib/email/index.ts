import "server-only";

export {
  EMAIL_CONFIG,
} from "./config";

export {
  EmailError,
} from "./errors";

export {
  sendEmail,
} from "./email.service";

export {
  sendPasswordResetEmail,
} from "./password-reset-email.service";

export type {
  EmailMessage,
  EmailTransport,
  EmailDeliveryResult,
  EmailTemplate,
  PasswordResetEmailInput,
} from "./types";
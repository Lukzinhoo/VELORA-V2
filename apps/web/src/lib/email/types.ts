export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface EmailDeliveryResult {
  id: string;
  provider: "mock" | "resend";
  accepted: boolean;
  simulated: boolean;
}

export interface EmailTransport {
  send(
    message: EmailMessage
  ): Promise<EmailDeliveryResult>;
}

export interface PasswordResetEmailInput {
  email: string;
  token: string;
  expiresAt: Date;
}

export interface EmailTemplate {
  subject: string;
  html: string;
  text: string;
}
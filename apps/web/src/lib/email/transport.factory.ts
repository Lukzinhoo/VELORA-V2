import "server-only";

import {
  getEmailProviderConfig,
} from "./provider";

import type {
  EmailProviderConfig,
} from "./provider";

import type {
  EmailTransport,
} from "./types";

import {
  MockEmailTransport,
} from "./transports/mock.transport";

import {
  ResendEmailTransport,
} from "./transports/resend.transport";

export interface SelectedEmailTransport {
  config: EmailProviderConfig;
  transport: EmailTransport;
}

export function createEmailTransport():
  SelectedEmailTransport {

  const config =
    getEmailProviderConfig();

  if (config.provider === "resend") {

    return {
      config,
      transport: new ResendEmailTransport(),
    };
  }

  return {
    config,
    transport: new MockEmailTransport(),
  };
}
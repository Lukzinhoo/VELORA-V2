export interface ResendSendPayload {
  from: string;
  to: string[];
  subject: string;
  html: string;
  text: string;
}

export interface ResendSendResponse {
  id: string;
}

export type ResendFetch = (
  input: string,
  init: RequestInit
) => Promise<Response>;
import "server-only";

import { isIP } from "node:net";

export type ClientIpMode =
  | "local"
  | "trusted-proxy";

export class ClientIpError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ClientIpError";
  }
}

/**
 * Expande um IPv6 valido para oito grupos.
 */
function expandIPv6(value: string): number[] {
  let input = value.toLowerCase();

  // Converter IPv4 embutido em IPv6.

  if (input.includes(".")) {
    const separator = input.lastIndexOf(":");
    const ipv4 = input.slice(separator + 1);

    if (isIP(ipv4) !== 4) {
      throw new ClientIpError("IPv4 embutido invalido.");
    }

    const bytes = ipv4.split(".").map(Number);

    const high = (
      (bytes[0] << 8) | bytes[1]
    ).toString(16);

    const low = (
      (bytes[2] << 8) | bytes[3]
    ).toString(16);

    input =
      input.slice(0, separator + 1) +
      high +
      ":" +
      low;
  }

  const parts = input.split("::");

  if (parts.length > 2) {
    throw new ClientIpError("IPv6 invalido.");
  }

  const left = parts[0]
    ? parts[0].split(":")
    : [];

  const right =
    parts.length === 2 && parts[1]
      ? parts[1].split(":")
      : [];

  const missing =
    8 - left.length - right.length;

  const groups =
    parts.length === 2
      ? [
          ...left,
          ...Array(missing).fill("0"),
          ...right,
        ]
      : left;

  if (groups.length !== 8) {
    throw new ClientIpError("IPv6 invalido.");
  }

  return groups.map(
    group => Number.parseInt(group, 16)
  );
}

/**
 * Normaliza identificadores para rate limiting.
 *
 * IPv4: endereco individual.
 * IPv6: prefixo /64.
 * IPv4-mapped IPv6: convertido para IPv4.
 */
export function normalizeClientIp(
  value: string
): string {
  if (
    !value ||
    value.length > 64 ||
    value !== value.trim() ||
    value.includes("%") ||
    value.includes(",")
  ) {
    throw new ClientIpError(
      "Endereco IP invalido."
    );
  }

  const version = isIP(value);

  if (version === 4) {
    return "ipv4:" + value;
  }

  if (version !== 6) {
    throw new ClientIpError(
      "Endereco IP invalido."
    );
  }

  const groups = expandIPv6(value);

  const mappedIPv4 =
    groups.slice(0, 5).every(
      group => group === 0
    ) &&
    groups[5] === 0xffff;

  if (mappedIPv4) {
    const bytes = [
      groups[6] >> 8,
      groups[6] & 255,
      groups[7] >> 8,
      groups[7] & 255,
    ];

    return "ipv4:" + bytes.join(".");
  }

  const prefix = groups
    .slice(0, 4)
    .map(
      group =>
        group.toString(16).padStart(4, "0")
    )
    .join(":");

  return "ipv6:" + prefix + "::/64";
}

function getMode(): ClientIpMode {
  const mode = process.env.CLIENT_IP_MODE;

  if (
    process.env.NODE_ENV !== "production" &&
    (mode === undefined || mode === "local")
  ) {
    return "local";
  }

  if (mode === "trusted-proxy") {
    return mode;
  }

  throw new ClientIpError(
    "CLIENT_IP_MODE ausente ou inseguro."
  );
}

/**
 * Modo local:
 * utiliza um identificador compartilhado.
 * Nao confia em cabecalhos enviados pelo cliente.
 *
 * Modo trusted-proxy:
 * exige infraestrutura que remova e sobrescreva
 * o cabecalho x-velora-client-ip.
 *
 * O acesso direto ao servidor de origem deve
 * ser bloqueado pela infraestrutura.
 */
export function getClientIpIdentifier(
  request: Request
): string {
  const mode = getMode();

  if (mode === "local") {
    return "local:development";
  }

  const value = request.headers.get(
    "x-velora-client-ip"
  );

  if (!value) {
    throw new ClientIpError(
      "IP confiavel indisponivel."
    );
  }

  return normalizeClientIp(value);
}
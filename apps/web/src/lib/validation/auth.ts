import { z } from "zod";

const emailSchema = z
  .string()
  .trim()
  .max(254)
  .email("Informe um e-mail valido.")
  .transform((value) => value.toLowerCase());

const passwordSchema = z
  .string()
  .min(12, "A senha deve ter pelo menos 12 caracteres.")
  .max(128, "A senha excede o limite permitido.");

export const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Informe seu nome.")
      .max(100),

    email: emailSchema,

    password: passwordSchema,

    confirmPassword: z.string().max(128),
  })
  .strict()
  .refine(
    (data) => data.password === data.confirmPassword,
    {
      message: "As senhas nao coincidem.",
      path: ["confirmPassword"],
    },
  );

export const loginSchema = z
  .object({
    email: emailSchema,

    password: z
      .string()
      .min(1, "Informe sua senha.")
      .max(128),
  })
  .strict();

export const forgotPasswordSchema = z
  .object({
    email: emailSchema,
  })
  .strict();

export const resetPasswordSchema = z
  .object({
    token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),

    password: passwordSchema,

    confirmPassword: z.string().max(128),
  })
  .strict()
  .refine(
    (data) => data.password === data.confirmPassword,
    {
      message: "As senhas nao coincidem.",
      path: ["confirmPassword"],
    },
  );

export type RegisterInput = z.infer<
  typeof registerSchema
>;

export type LoginInput = z.infer<
  typeof loginSchema
>;
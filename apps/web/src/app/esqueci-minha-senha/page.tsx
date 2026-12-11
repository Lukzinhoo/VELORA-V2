import type { Metadata } from "next";

import ForgotPasswordScreen from
  "@/components/auth/forgot-password-screen";

export const metadata: Metadata = {
  title: "Recuperar senha | VELORA",

  description:
    "Recupere o acesso a sua conta VELORA com seguranca.",

  robots: {
    index: false,
    follow: false,
  },

  referrer: "no-referrer",
};

export default function ForgotPasswordPage() {
  return <ForgotPasswordScreen />;
}
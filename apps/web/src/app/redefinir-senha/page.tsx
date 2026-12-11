import type { Metadata } from "next";

import ResetPasswordScreen from
  "@/components/auth/reset-password-screen";

export const metadata: Metadata = {
  title: "Redefinir senha | VELORA",

  description:
    "Redefina sua senha com seguranca.",

  robots: {
    index: false,
    follow: false,
  },

  referrer: "no-referrer",
};

export default function ResetPasswordPage() {
  return <ResetPasswordScreen />;
}
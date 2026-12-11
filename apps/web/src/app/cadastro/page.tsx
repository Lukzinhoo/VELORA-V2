import type { Metadata } from "next";
import { RegisterScreen } from "@/components/auth/register-screen";

export const metadata: Metadata = {
  title: "Criar conta | VELORA",
  description:
    "Comece sua jornada com o VELORA.",
};

export default function RegisterPage() {
  return <RegisterScreen />;
}
import type { Metadata } from "next";
import { Suspense } from "react";
import { RegisterForm } from "@/components/forms/register-form";
import { AuthPageLayout } from "@/components/auth/auth-page-layout";

export const metadata: Metadata = {
  title: "Crear cuenta",
  description: "Regístrate en Cultura Platform para guardar favoritos y gestionar tu cuenta.",
  robots: { index: false, follow: false },
};

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string | string[] }>;
}) {
  const { callbackUrl } = await searchParams;
  return (
    <AuthPageLayout active="register" callbackUrl={callbackUrl}>
      <Suspense fallback={null}>
        <RegisterForm />
      </Suspense>
    </AuthPageLayout>
  );
}

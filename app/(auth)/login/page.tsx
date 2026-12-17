import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/forms/login-form";
import { currentActor } from "@/lib/auth/session";
import { AuthPageLayout } from "@/components/auth/auth-page-layout";

export const metadata: Metadata = {
  title: "Iniciar sesión",
  description: "Accede a tu cuenta en Cultura Platform.",
  robots: { index: false, follow: false },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string | string[] }>;
}) {
  if (await currentActor()) redirect("/dashboard");
  const { callbackUrl } = await searchParams;
  return (
    <AuthPageLayout active="login" callbackUrl={callbackUrl}>
      <LoginForm />
    </AuthPageLayout>
  );
}

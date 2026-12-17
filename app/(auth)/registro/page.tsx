import type { Metadata } from "next";
import { Suspense } from "react";
import { RegisterForm } from "@/components/forms/register-form";
import { AuthPageLayout } from "@/components/auth/auth-page-layout";
import { locationRepository } from "@/lib/repositories/location.repository";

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
  const [{ callbackUrl }, rawCities] = await Promise.all([
    searchParams,
    locationRepository.cityOptions().catch(() => []),
  ]);
  const cities = rawCities.map((c) => ({ id: c.id, label: `${c.name}, ${c.region.name}` }));
  return (
    <AuthPageLayout active="register" callbackUrl={callbackUrl}>
      <Suspense fallback={null}>
        <RegisterForm cities={cities} />
      </Suspense>
    </AuthPageLayout>
  );
}

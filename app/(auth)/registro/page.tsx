import { Suspense } from "react";
import { RegisterForm } from "@/components/forms/register-form";
import { PageContainer } from "@/components/ui/page-container";

export default function RegisterPage() {
  return (
    <PageContainer
      component="main"
      sx={{ minHeight: "70vh", display: "grid", placeItems: "center" }}
    >
      <Suspense fallback={null}>
        <RegisterForm />
      </Suspense>
    </PageContainer>
  );
}

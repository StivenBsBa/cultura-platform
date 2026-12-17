import Link from "next/link";
import { Box } from "@mui/material";
import { PageContainer } from "@/components/ui/page-container";
import { internalCallbackUrl } from "@/lib/auth/callback-url";

type AuthPageLayoutProps = {
  active: "login" | "register";
  callbackUrl?: string | string[];
  children: React.ReactNode;
};

const options = [
  { id: "login", href: "/login", label: "Iniciar sesión" },
  { id: "register", href: "/registro", label: "Registrarse" },
] as const;

export function AuthPageLayout({ active, callbackUrl, children }: AuthPageLayoutProps) {
  const rawCallbackUrl = Array.isArray(callbackUrl)
    ? (callbackUrl[0] ?? null)
    : (callbackUrl ?? null);
  const safeCallbackUrl = callbackUrl === undefined ? null : internalCallbackUrl(rawCallbackUrl);

  return (
    <PageContainer
      component="main"
      sx={{ minHeight: "70vh", display: "grid", placeItems: "center" }}
    >
      <Box sx={{ width: "min(100%, 480px)", mx: "auto" }}>
        <Box
          sx={{
            overflow: "hidden",
            bgcolor: "background.paper",
            border: "1px solid #e7e3d9",
            borderRadius: 3,
            boxShadow: "0 18px 48px rgba(21, 60, 50, 0.1)",
          }}
        >
          <Box
            component="nav"
            aria-label="Opciones de autenticación"
            sx={{
              display: "grid",
              gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
              gap: 0.5,
              p: 0.75,
              bgcolor: "#f1eee5",
              borderBottom: "1px solid #e7e3d9",
            }}
          >
            {options.map((option) => {
              const href = safeCallbackUrl
                ? { pathname: option.href, query: { callbackUrl: safeCallbackUrl } }
                : option.href;
              const selected = active === option.id;
              return (
                <Link
                  key={option.id}
                  href={href}
                  aria-current={selected ? "page" : undefined}
                  className="auth-page-layout__option"
                >
                  {option.label}
                </Link>
              );
            })}
          </Box>
          <Box sx={{ p: { xs: 2.25, sm: 3 } }}>{children}</Box>
        </Box>
      </Box>
    </PageContainer>
  );
}

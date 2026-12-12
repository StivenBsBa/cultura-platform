import { render } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { AuthSessionProvider } from "@/components/auth/session-provider";

const state = vi.hoisted(() => ({ status: "loading", refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: state.refresh }) }));
vi.mock("next-auth/react", () => ({
  SessionProvider: ({ children }: { children: ReactNode }) => children,
  useSession: () => ({ status: state.status }),
}));
vi.mock("@/components/auth/forced-password-change-modal", () => ({
  ForcedPasswordChangeModal: () => null,
}));

it("actualiza las vistas del servidor solo al perder una sesión activa", () => {
  const view = () => <AuthSessionProvider>Contenido</AuthSessionProvider>;
  const { rerender } = render(view());
  for (const status of ["unauthenticated", "authenticated", "loading"]) {
    state.status = status;
    rerender(view());
  }
  expect(state.refresh).not.toHaveBeenCalled();
  state.status = "unauthenticated";
  rerender(view());
  rerender(view());
  expect(state.refresh).toHaveBeenCalledTimes(1);
});

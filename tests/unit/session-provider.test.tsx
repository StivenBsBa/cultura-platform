// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { AuthSessionProvider } from "@/components/auth/session-provider";

const state = vi.hoisted(() => ({ status: "loading", role: "USER", refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: state.refresh }) }));
vi.mock("next-auth/react", () => ({
  SessionProvider: ({ children }: { children: ReactNode }) => children,
  useSession: () => ({ status: state.status, data: { user: { role: state.role } } }),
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

it("actualiza la navegación si cambia el rol con la sesión abierta", () => {
  state.status = "authenticated";
  state.refresh.mockClear();
  state.role = "CREATOR";
  const { rerender } = render(<AuthSessionProvider>Contenido</AuthSessionProvider>);
  state.role = "USER";
  rerender(<AuthSessionProvider>Contenido</AuthSessionProvider>);
  expect(state.refresh).toHaveBeenCalledTimes(1);
});

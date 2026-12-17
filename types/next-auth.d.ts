import type { Role } from "@/generated/prisma/client";
import { DefaultSession } from "next-auth";
declare module "next-auth" {
  interface User {
    passwordVersion?: string;
    role?: Role;
    mustChangePassword?: boolean;
  }
  interface Session {
    user: { id?: string; role?: Role; mustChangePassword?: boolean } & DefaultSession["user"];
  }
}
declare module "next-auth/jwt" {
  interface JWT {
    passwordVersion?: string;
    role?: Role;
    mustChangePassword?: boolean;
  }
}

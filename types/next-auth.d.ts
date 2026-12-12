import { DefaultSession } from "next-auth";
declare module "next-auth" {
  interface User {
    passwordVersion?: string;
    role?: string;
    mustChangePassword?: boolean;
  }
  interface Session {
    user: { id?: string; role?: string; mustChangePassword?: boolean } & DefaultSession["user"];
  }
}
declare module "next-auth/jwt" {
  interface JWT {
    passwordVersion?: string;
    role?: string;
    mustChangePassword?: boolean;
  }
}

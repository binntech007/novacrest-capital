
import type { DefaultSession } from "next-auth";

type UserRole = "ADMIN" | "CUSTOMER" | "TRADER";
type UserStatus = "ACTIVE" | "BLOCKED";

declare module "next-auth" {
  interface User {
    role: UserRole;
    status: UserStatus;
  }

  interface Session {
    user: {
      id: string;
      role: UserRole;
      status: UserStatus;
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    role?: UserRole;
    status?: UserStatus;
  }
}

import type { AdminRole } from "@prisma/client";
import { getSession, type SessionContext } from "@/lib/auth/session";

/**
 * Build Spec Section 9.2: the role permission matrix, enforced
 * server-side on every admin route handler and server action.
 * Middleware alone is not trusted for this.
 */
const ROLE_RANK: Record<AdminRole, number> = { STAFF: 1, MANAGER: 2, OWNER: 3 };

export type Capability =
  | "orders.view"
  | "orders.updateStatus"
  | "orders.cancel"
  | "orders.refund"
  | "inventory.view"
  | "inventory.adjust"
  | "products.manage"
  | "content.manage"
  | "reports.view"
  | "pickup.manageSettings"
  | "pickup.reverseCollection"
  | "settings.manage"
  | "users.manage";

const CAPABILITY_MIN_ROLE: Record<Capability, AdminRole> = {
  "orders.view": "STAFF",
  "orders.updateStatus": "STAFF",
  "orders.cancel": "MANAGER",
  "orders.refund": "MANAGER",
  "inventory.view": "STAFF",
  "inventory.adjust": "MANAGER",
  "products.manage": "MANAGER",
  "content.manage": "MANAGER",
  "reports.view": "MANAGER",
  "pickup.manageSettings": "MANAGER",
  // Build Spec Section 15.3: reversing a marked-collected order is
  // OWNER-only — unlike the forward scan/redeem action, which any staff
  // with orders.updateStatus can do.
  "pickup.reverseCollection": "OWNER",
  "settings.manage": "OWNER",
  "users.manage": "OWNER",
};

export class AuthError extends Error {
  constructor(
    public status: 401 | 403,
    message: string,
  ) {
    super(message);
  }
}

/** Throws 401 if not signed in, 403 if signed in but lacking the capability. */
export async function requireCapability(capability: Capability): Promise<SessionContext> {
  const session = await getSession();
  if (!session) {
    throw new AuthError(401, "Not signed in.");
  }
  if (ROLE_RANK[session.role] < ROLE_RANK[CAPABILITY_MIN_ROLE[capability]]) {
    throw new AuthError(403, "You don't have permission to do this.");
  }
  return session;
}

/** For pages/routes that only need to know someone is signed in, any role. */
export async function requireSession(): Promise<SessionContext> {
  const session = await getSession();
  if (!session) {
    throw new AuthError(401, "Not signed in.");
  }
  return session;
}

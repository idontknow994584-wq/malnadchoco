import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";

export const instant = false;

export default async function AdminIndexPage() {
  const session = await getSession();
  redirect(session ? "/admin/dashboard" : "/admin/login");
}

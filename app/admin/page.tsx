import { notFound } from "next/navigation";
import { requireUser } from "../server/session";
import { isAdmin } from "../server/policy";
import { PrivateView } from "../features/auth/session";
import Dashboard from "./Dashboard";
export default async function Admin() {
  const uid = await requireUser("/admin");
  if (!isAdmin(uid)) notFound();
  return (
    <PrivateView uid={uid}>
      <Dashboard />
    </PrivateView>
  );
}

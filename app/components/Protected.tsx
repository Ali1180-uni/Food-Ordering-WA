import { requireUser } from "../server/session";
import { PrivateView } from "../features/auth/session";
export default async function Protected({
  path,
  children,
}: {
  path: string;
  children: React.ReactNode;
}) {
  const uid = await requireUser(path);
  return <PrivateView uid={uid}>{children}</PrivateView>;
}

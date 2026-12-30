import { destinations } from "../../features/auth/paths";
import Protected from "../../components/Protected";
import { Account } from "../../features/orders/Account";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ from?: string }>;
}) {
  const { from } = await searchParams;
  const suffix =
    typeof from === "string" && destinations.includes(from)
      ? "?from=" + encodeURIComponent(from)
      : "";
  return (
    <Protected path={"/profile" + suffix}>
      <Account
        section="profile"
        enabled={process.env.FIRESTORE_ENABLED === "true"}
      />
    </Protected>
  );
}

import Protected from "../../components/Protected";
import { Account } from "../../features/orders/Account";
export default function Page() {
  return (
    <Protected path="/tracking">
      <Account
        section="tracking"
        enabled={process.env.FIRESTORE_ENABLED === "true"}
      />
    </Protected>
  );
}

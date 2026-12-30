import Protected from "../../components/Protected";
import { Checkout } from "../../features/orders/Checkout";
import { extras } from "../../catalog";
export default function Page() {
  return (
    <Protected path="/buy">
      <Checkout
        extras={extras}
        enabled={process.env.FIRESTORE_ENABLED === "true"}
      />
    </Protected>
  );
}

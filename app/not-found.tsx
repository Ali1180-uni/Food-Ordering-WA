import { Pizza, ArrowLeft } from "lucide-react";
export default function Missing() {
  return (
    <main className="lost">
      <div>
        <Pizza size={76} />
        <h1>404</h1>
        <h2>Off the menu</h2>
        <p>We couldn’t find that page.</p>
        <a className="primary" href="/">
          <ArrowLeft size={18} /> Back to home
        </a>
      </div>
    </main>
  );
}

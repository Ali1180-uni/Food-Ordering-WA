"use client";
import { ChefHat } from "lucide-react";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="lost">
      <div>
        <ChefHat size={70} />
        <h2>Something went wrong</h2>
        <p>We couldn’t load this page.</p>
        <button className="primary" onClick={reset}>
          Try again
        </button>
        <a href="/">Back to home</a>
      </div>
    </main>
  );
}

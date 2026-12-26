import { Send } from "lucide-react";
import Link from "next/link";

export default async function LoginPage({
  searchParams
}: {
  searchParams: Promise<{ sent?: string; error?: string }>;
}) {
  const { sent, error } = await searchParams;

  return (
    <main className="page">
      <h1>Login</h1>
      <section className="card sky stack">
        <p className="muted">
          Enter your email and BlinkBox will send a secure link that converts or restores your
          account.
        </p>
        {sent ? <p className="muted">Email sent. You can keep using BlinkBox in this browser.</p> : null}
        {error ? <p className="muted">That email link could not be used. Please request a new one.</p> : null}
        <form className="stack" action="/api/identity/email" method="post">
          <label>
            Email
            <input name="email" type="email" required />
          </label>
          <button type="submit">
            <Send size={18} strokeWidth={3} />
            Send login link
          </button>
        </form>
        <Link className="button secondary" href="/onboarding">
          Continue onboarding
        </Link>
      </section>
    </main>
  );
}

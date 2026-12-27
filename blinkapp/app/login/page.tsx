import { Send } from "lucide-react";
import Link from "next/link";

export default async function LoginPage({
  searchParams
}: {
  searchParams: Promise<{ next?: string; sent?: string; error?: string }>;
}) {
  const { sent, error, next } = await searchParams;

  return (
    <main className="page">
      <h1>{next === "/admin" ? "Admin login" : "Login"}</h1>
      {next === "/admin" && process.env.VERCEL_ENV === "preview" && (
        <form action="/api/auth/google" method="post" className="card stack">
          <button type="submit">Sign in with Google</button>
          <p>For authorized BlinkBox administrators only.</p>
        </form>
      )}
      <section className="card sky stack">
        <p className="muted">
          Enter your email and BlinkBox will send a secure link that converts or restores your
          account.
        </p>
        {sent ? <p className="muted">Email sent. You can keep using BlinkBox in this browser.</p> : null}
        {error ? <p className="muted">{error === "google" ? "Google sign-in failed. Use an authorized admin account or request an email link." : error === "delivery_failed" ? "We couldn't send the email. Please try again." : "That email link could not be used. Please request a new one."}</p> : null}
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

import Link from "next/link";

export default function LoginPage() {
  return (
    <main className="page">
      <h1>Login</h1>
      <section className="card">
        <p className="muted">
          Sign in to manage your surprise budget, gift history, and support requests.
        </p>
        <Link className="button" href="/">
          Continue
        </Link>
      </section>
    </main>
  );
}

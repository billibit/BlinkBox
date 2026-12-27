export default function SignupPage() {
  return (
    <main className="page">
      <h1>Signup</h1>
      <section className="card">
        <p className="muted">
          Start with onboarding. BlinkBox creates a local anonymous account first, then emails a
          recovery link that can convert it into an official account.
        </p>
        <a className="button" href="/onboarding">
          Start onboarding
        </a>
      </section>
    </main>
  );
}

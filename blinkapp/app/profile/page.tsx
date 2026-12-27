import { withPageState } from "@/lib/database-state";
import { getShippingAddress } from "@/lib/address-service";
import { getCurrentUser } from "@/lib/auth";
import { Send, UserRound } from "lucide-react";

export const dynamic = "force-dynamic";

async function ProfilePage({
  searchParams
}: {
  searchParams: Promise<{ saved?: string; email?: string; shipping?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) return null;
  const address = getShippingAddress(user.id);
  const { saved, email, shipping } = await searchParams;

  return (
    <main className="page">
      <h1>Profile</h1>
      <p className="lede">
        Update your email, personal details, and where physical gifts should be shipped.
      </p>
      {saved ? (
        <section className="card mint setup-banner">
          <h2>Profile saved</h2>
          <p className="muted">
            {email === "sent"
              ? "We sent a new email link. You can keep using BlinkBox in this browser while the email is pending."
              : "Your profile and shipping address are updated."}
          </p>
        </section>
      ) : null}
      {email === "required" ? (
        <section className="card soft setup-banner" role="alert">
          <h2>Email needed</h2>
          <p className="muted">
            Add an email so BlinkBox can send account access and gift updates.
          </p>
        </section>
      ) : null}
      {shipping === "required" ? (
        <section className="card soft setup-banner" role="alert">
          <h2>Shipping needed</h2>
          <p className="muted">
            Stripe setup is complete, but BlinkBox still needs a shipping address before a
            physical gift can be fulfilled.
          </p>
        </section>
      ) : null}
      <form className="card soft stack center-card" action="/api/profile" method="post">
        <h2>
          <UserRound size={22} strokeWidth={3} /> Account details
        </h2>
        <label>
          Email
          <input
            name="email"
            type="email"
            defaultValue={user.pendingEmail ?? user.email ?? ""}
            required
          />
        </label>
        <label>
          Name
          <input name="name" defaultValue={user.name} required />
        </label>
        <label>
          Tell me about yourself
          <textarea
            name="aboutYourself"
            defaultValue={user.aboutYourself ?? ""}
            placeholder="Things you love, things you avoid, hobbies, colors, routines, moods..."
            required
          />
        </label>
        <div className="split-fields">
          <label>
            Recipient name
            <input name="recipientName" defaultValue={address?.recipientName ?? user.name} required />
          </label>
          <label>
            Country
            <input name="country" defaultValue={address?.country ?? "US"} maxLength={2} required />
          </label>
        </div>
        <label>
          Shipping address
          <input name="line1" defaultValue={address?.line1 ?? ""} required />
        </label>
        <label>
          Apartment, suite, or unit
          <input name="line2" defaultValue={address?.line2 ?? ""} />
        </label>
        <div className="split-fields">
          <label>
            City
            <input name="city" defaultValue={address?.city ?? ""} required />
          </label>
          <label>
            State
            <input name="state" defaultValue={address?.state ?? ""} required />
          </label>
        </div>
        <label>
          ZIP or postal code
          <input name="zip" defaultValue={address?.zip ?? ""} required />
        </label>
        <button type="submit">
          <Send size={18} strokeWidth={3} />
          Save profile
        </button>
      </form>
    </main>
  );
}

export default withPageState(ProfilePage);

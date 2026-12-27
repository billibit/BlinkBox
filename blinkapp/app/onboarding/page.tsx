import { isStorefrontOpen } from "@/lib/storefront-service";
import { redirect } from "next/navigation";
import { withPageState } from "@/lib/database-state";
import { getCurrentUser } from "@/lib/auth";
import { Sparkles } from "lucide-react";
import Link from "next/link";

export const dynamic = "force-dynamic";

async function OnboardingPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (!isStorefrontOpen()) redirect("/");
  const user = await getCurrentUser({ allowSeedFallback: false });
  const { error } = await searchParams;

  return (
    <main className="page">
      <h1>Onboarding</h1>
      <p className="lede">
        Tell BlinkBox a little about yourself. Your AI companion will use it to understand your
        taste and prepare better surprises.
      </p>

      <section className="onboarding-flow">
        <form className="card soft stack center-card" action="/api/onboarding" method="post">
          <h2>Tell me about yourself</h2>
          {error ? (
            <p className="muted" role="alert">
              {error === "terms_required"
                ? "Please accept the BlinkBox Terms and Conditions before continuing."
                : "Please check your onboarding details and try again."}
            </p>
          ) : null}
          <label>
            Name
            <input name="name" defaultValue={user?.name ?? ""} required />
          </label>
          <label>
            Tell me about yourself
            <textarea
              name="aboutYourself"
              placeholder="Things you love, things you avoid, tiny joys, hobbies, colors, snacks, routines, moods..."
              defaultValue={user?.aboutYourself ?? ""}
              required
            />
          </label>
          <label>Companion style
            <select name="personality" defaultValue={user?.personality ?? "cozy"}>
              <option value="cozy">Cozy</option>
              <option value="curious">Curious</option>
              <option value="bright">Bright</option>
            </select>
          </label>
          <label>Gift format
            <select name="giftFormat" defaultValue={user?.giftFormat ?? "either"}>
              <option value="either">Physical or digital</option>
              <option value="physical">Physical only</option>
              <option value="digital">Digital only</option>
            </select>
          </label>
          <label>Favorite categories
            <input name="favoriteCategories" maxLength={500} placeholder="Tea, art, books" defaultValue={user?.favoriteCategories} />
          </label>
          <label>Blocked categories
            <input name="blockedCategories" maxLength={500} placeholder="Enter exact category names, separated by commas" defaultValue={user?.blockedCategories} />
          </label>
          <fieldset className="stack">
            <legend>Optional gift limits</legend>
            <p>Leave blank to use your budget and schedule.</p>
            <label>Maximum gifts per calendar month
              <input type="number" min="1" max="31" name="maxMonthlyGifts" defaultValue={user?.maxMonthlyGifts} />
            </label>
            <label>Minimum days between gifts
              <input type="number" min="1" max="365" name="minGiftDays" defaultValue={user?.minGiftDays} />
            </label>
            <label>Maximum price per gift (USD)
              <input type="number" min="0.50" max="500" step="0.01" name="maxGiftPrice"
                defaultValue={user?.maxGiftCents ? user.maxGiftCents / 100 : undefined} />
            </label>
          </fieldset>
          <label className="check-row">
            <input name="acceptedTerms" type="checkbox" required />
            <span>
              I accept the BlinkBox{" "}
              <Link href="/terms" target="_blank">
                Terms and Conditions
              </Link>
              .
            </span>
          </label>
          <button type="submit">
            <Sparkles size={18} strokeWidth={3} />
            Save
          </button>
        </form>

        <section className="card mint stack quiet-note">
          <h2>A quiet start</h2>
          <p className="muted">
            Your answers help BlinkBox understand your taste without revealing what comes next.
          </p>
          <p className="muted">You can update these details any time.</p>
        </section>
      </section>
    </main>
  );
}

export default withPageState(OnboardingPage);

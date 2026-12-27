import { withPageState } from "@/lib/database-state";
import { getCurrentUser } from "@/lib/auth";
import { getOrderView } from "@/lib/order-service";
import { MessageCircleHeart } from "lucide-react";

export const dynamic = "force-dynamic";

async function FeedbackPage({ params }: { params: Promise<{ orderId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return null;
  const { orderId } = await params;
  const order = getOrderView(orderId);
  if (!order || order.userId !== user.id || order.status !== "fulfilled") {
    return (
      <main className="page">
        <h1>Gift feedback</h1>
        <section className="card soft">
          <p className="muted">This gift is not available for feedback.</p>
        </section>
      </main>
    );
  }

  return (
    <main className="page">
      <h1>Gift feedback</h1>
      <form className="card soft stack" action="/api/feedback" method="post">
        <input name="orderId" type="hidden" value={orderId} />
        <p className="muted">{order?.item?.name ?? "Gift order"}</p>
        <label>
          Rating
          <select name="rating" defaultValue="5">
            <option value="5">5 - loved it</option>
            <option value="4">4 - good</option>
            <option value="3">3 - okay</option>
            <option value="2">2 - missed</option>
            <option value="1">1 - bad fit</option>
          </select>
        </label>
        <label>
          Did you like it?
          <select name="liked" defaultValue="true">
            <option value="true">Yes</option>
            <option value="false">No</option>
          </select>
        </label>
        <label>
          Comment
          <textarea name="comment" placeholder="What should BlinkBox learn?" />
        </label>
        <button type="submit">
          <MessageCircleHeart size={18} strokeWidth={3} />
          Save feedback
        </button>
      </form>
    </main>
  );
}

export default withPageState(FeedbackPage);

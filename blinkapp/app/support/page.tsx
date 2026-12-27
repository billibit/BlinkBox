import { listOrdersForUser } from "@/lib/order-service";
import { withPageState } from "@/lib/database-state";
import { getCurrentUser } from "@/lib/auth";
import { listSupportRequests } from "@/lib/support-service";
import { Send } from "lucide-react";

export const dynamic = "force-dynamic";

async function SupportPage() {
  const user = await getCurrentUser();
  if (!user) return null;
  const requests = listSupportRequests().filter((request) => request.userId === user.id);

  return (
    <main className="page">
      <h1>Support</h1>
      <section className="grid">
        <form className="card sky stack" action="/api/support" method="post">
          <h2>Open request</h2>
          <label>
            Type
            <select name="type">
              <option value="question">Question</option>
              <option value="replacement">Replacement</option>
              <option value="refund">Refund</option>
            </select>
          </label>
          <label>
            Related order
            <select name="orderId">
              <option value="">General question</option>
              {listOrdersForUser(user.id).map(order => (
                <option key={order.id} value={order.id}>{order.id} · {order.status}</option>
              ))}
            </select>
          </label>
          <label>
            Message
            <textarea name="message" required />
          </label>
          <button type="submit">
            <Send size={18} strokeWidth={3} />
            Submit
          </button>
        </form>
        <section className="card soft">
          <h2>Requests</h2>
          {requests.length ? (
            requests.map((request) => (
              <p key={request.id}>
                <strong>{request.type} · {request.status}</strong><br />
                {request.orderId && <span>{request.orderId}<br /></span>}
                <span className="muted">{request.message}</span>
                {request.resolution && <span><br />Reply from BlinkBox — {request.resolution}</span>}
              </p>
            ))
          ) : (
            <p className="muted">No support requests yet.</p>
          )}
        </section>
      </section>
    </main>
  );
}

export default withPageState(SupportPage);

import { withPageState } from "@/lib/database-state";
import { getCurrentUser } from "@/lib/auth";
import {
  getCurrentBudgetPeriod,
  getLatestBudget,
  getRemainingBudget
} from "@/lib/budget-service";
import { getShippingAddress } from "@/lib/address-service";
import { getDefaultPaymentMethod } from "@/lib/payment-method-service";
import { BudgetCompleteView } from "../budget-complete-view";

export const dynamic = "force-dynamic";

async function BudgetCompletePage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const budget = getLatestBudget(user.id);
  const period = getCurrentBudgetPeriod(user.id);
  const remainingBudget = getRemainingBudget(user.id);
  const paymentMethod = getDefaultPaymentMethod(user.id);
  const shippingAddress = getShippingAddress(user.id);

  return (
    <BudgetCompleteView
      budget={budget}
      period={period}
      paymentMethod={paymentMethod}
      remainingBudget={remainingBudget}
      shippingAddress={shippingAddress}
    />
  );
}

export default withPageState(BudgetCompletePage);

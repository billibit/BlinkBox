import { getCurrentUser } from "@/lib/auth";
import {
  getCurrentBudgetPeriod,
  getLatestBudget,
  getRemainingBudget
} from "@/lib/budget-service";
import { getDefaultPaymentMethod } from "@/lib/payment-method-service";
import { BudgetCompleteView } from "../budget-complete-view";

export const dynamic = "force-dynamic";

export default async function BudgetCompletePage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const budget = getLatestBudget(user.id);
  const period = getCurrentBudgetPeriod(user.id);
  const remainingBudget = getRemainingBudget(user.id);
  const paymentMethod = getDefaultPaymentMethod(user.id);

  return (
    <BudgetCompleteView
      budget={budget}
      period={period}
      paymentMethod={paymentMethod}
      remainingBudget={remainingBudget}
    />
  );
}

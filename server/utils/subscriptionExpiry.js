
import users from "../Modals/Auth.js";
import Payment from "../Modals/Payment.js";
import { syncSubscription } from "../controllers/subscription.js";

export const startSubscriptionExpiryJob = () => {
  const checkSubscriptions = async () => {
    try {
      const now = new Date();

      const activePaymentUsers = await Payment.distinct("userId", {
        status: "paid",
        accessCancelled: { $ne: true },
        subscriptionStartDate: { $lte: now },
        subscriptionExpiryDate: { $gt: now },
      });

      const subscribedUsers = await users
        .find({ subscriptionPlan: { $ne: "Free" } })
        .distinct("_id");

      const userIds = new Set([
        ...activePaymentUsers.map(String),
        ...subscribedUsers.map(String),
      ]);

      for (const userId of userIds) {
        try {
          await syncSubscription(userId);
        } catch (error) {
          console.error(
            "Subscription sync failed for:",
            userId,
            error.message
          );
        }
      }
    } catch (error) {
      console.error("Subscription expiry job failed:", error);
    }
  };

  checkSubscriptions();
  setInterval(checkSubscriptions, 60 * 1000);
};

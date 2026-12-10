
import express from "express";
import {
  createOrder,
  verifyPayment,
  syncSubscription,
  getBillingHistory,
  downloadInvoice,
  updatePaymentStatus,
  recoverPayment,
  cancelSubscription,
    resendInvoice,
} from "../controllers/subscription.js";
import { verifyUser } from "../middleware/auth.js";

const routes = express.Router();

routes.post("/create-order", verifyUser, createOrder);
routes.post("/verify-payment", verifyUser, verifyPayment);
routes.post("/update-payment-status", verifyUser, updatePaymentStatus);
routes.post("/recover-payment", verifyUser, recoverPayment);
routes.post("/cancel", verifyUser, cancelSubscription);
routes.post("/resend-invoice/:paymentId", verifyUser, resendInvoice);

routes.get("/sync", verifyUser, async (req, res) => {
  try {
    const user = await syncSubscription(req.user._id);

    return res.status(200).json({
      success: true,
      plan: user.subscriptionPlan,
      startDate: user.subscriptionStartDate,
      expiryDate: user.subscriptionExpiryDate,
    });
  } catch (error) {
    console.error("Subscription sync error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to sync subscription",
    });
  }
});

routes.get("/billing-history", verifyUser, getBillingHistory);
routes.get("/invoice/:paymentId", verifyUser, downloadInvoice);

export default routes;

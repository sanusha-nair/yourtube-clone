import React, { useEffect, useState } from "react";
import Script from "next/script";
import axiosInstance from "@/lib/axiosinstance";
import { useUser } from "@/lib/AuthContext";
import { auth } from "@/lib/firebase";

const plans = [
  {
    name: "Bronze",
    description: "For regular viewers",
    prices: { Monthly: 49, Quarterly: 129, Yearly: 449 },
    features: [
      "Unlimited video access",
      "HD streaming",
      "Offline downloads",
      "Ad-free viewing",
    ],
  },
  {
    name: "Silver",
    description: "For frequent viewers",
    prices: { Monthly: 99, Quarterly: 269, Yearly: 899 },
    features: [
      "All Bronze benefits",
      "Full premium content access",
      "Exclusive premium courses",
      "Higher daily usage limits",
    ],
  },
  {
    name: "Gold",
    description: "For the best experience",
    prices: { Monthly: 199, Quarterly: 549, Yearly: 1799 },
    features: [
      "All Silver benefits",
      "Priority content access",
      "Highest daily usage limits",
      "All premium features",
    ],
  },
];

type BillingCycle = "Monthly" | "Quarterly" | "Yearly";

declare global {
  interface Window {
    Razorpay: any;
  }
}

export default function Membership() {
  const { user, login } = useUser();

  const [billingCycle, setBillingCycle] = useState<BillingCycle>("Monthly");
  const [loadingPlan, setLoadingPlan] = useState("");
  const [checkoutLoaded, setCheckoutLoaded] = useState(false);
  const [message, setMessage] = useState("");
  const [syncing, setSyncing] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const refreshMembership = async () => {
    const syncResponse = await axiosInstance.get("/subscription/sync");

    const firebaseUser = auth.currentUser;

    if (firebaseUser) {
      const refreshedUser = await axiosInstance.post("/user/login", {
        email: firebaseUser.email,
        name: firebaseUser.displayName,
        image: firebaseUser.photoURL || "https://github.com/shadcn.png",
      });

      login({
        ...refreshedUser.data.result,
        subscriptionPlan: syncResponse.data.plan,
        subscriptionStartDate: syncResponse.data.startDate,
        subscriptionExpiryDate: syncResponse.data.expiryDate,
      });
    }
  };

  useEffect(() => {
    let cancelled = false;

    const syncMembership = async () => {
      if (!user || !auth.currentUser) return;

      try {
        setSyncing(true);

        let recoveredAny = false;

        const historyResponse = await axiosInstance.get(
          "/subscription/billing-history",
        );

        const pendingPayments = historyResponse.data.payments.filter(
          (payment: any) =>
            payment.status === "created" ||
            (payment.status === "paid" &&
              ["pending", "failed"].includes(payment.emailStatus)),
        );

        for (const payment of pendingPayments) {
          if (cancelled) return;

          try {
            const recovery = await axiosInstance.post(
              "/subscription/recover-payment",
              {
                orderId: payment.orderId,
              },
            );

            if (
              recovery.data.recovered === true &&
              recovery.data.message === "Subscription activated successfully"
            ) {
              recoveredAny = true;
            }
          } catch (error: any) {
            console.log(
              "Payment recovery not completed:",
              payment.orderId,
              error.response?.data?.message || error.message,
            );
          }
        }

        if (cancelled) return;

        await refreshMembership();

        if (recoveredAny && !cancelled) {
          setMessage("Your previous payment has been verified successfully.");
        }
      } catch (error: any) {
        console.error("Membership recovery error:", error);

        if (!cancelled) {
          setMessage("Unable to refresh membership status.");
        }
      } finally {
        if (!cancelled) {
          setSyncing(false);
        }
      }
    };

    syncMembership();

    return () => {
      cancelled = true;
    };
  }, [user?._id]);

  const expiryDate = user?.subscriptionExpiryDate
    ? new Date(user.subscriptionExpiryDate)
    : null;

  const isActive =
    user?.subscriptionPlan !== "Free" &&
    expiryDate !== null &&
    expiryDate > new Date();

  const handleCancelSubscription = async () => {
    if (!user || !auth.currentUser) {
      setMessage("Please sign in before cancelling your membership.");
      return;
    }

    const confirmed = window.confirm(
      "Are you sure you want to cancel your membership? Premium access will end immediately. No refund will be issued. Any already-paid queued membership will still activate on its scheduled date. Your billing history will be preserved.",
    );

    if (!confirmed) return;

    try {
      setCancelling(true);
      setMessage("");

      const response = await axiosInstance.post("/subscription/cancel");

      await refreshMembership();

      setMessage(
        response.data.message || "Your membership has been cancelled.",
      );
    } catch (error: any) {
      console.error("Subscription cancellation error:", error);

      setMessage(
        error.response?.data?.message ||
          "Unable to cancel your membership. Please try again.",
      );
    } finally {
      setCancelling(false);
    }
  };

  const handlePurchase = async (plan: string) => {
    if (!user || !auth.currentUser) {
      setMessage("Please sign in before purchasing a membership.");
      return;
    }

    if (!checkoutLoaded || !window.Razorpay) {
      setMessage("Payment system is still loading. Please try again.");
      return;
    }

    try {
      setLoadingPlan(plan);
      setMessage("");

      const orderResponse = await axiosInstance.post(
        "/subscription/create-order",
        {
          plan,
          billingCycle,
        },
      );

      const order = orderResponse.data;

      let paymentOutcomeHandled = false;

      const options = {
        key: order.key,
        amount: order.amount,
        currency: order.currency,
        name: "YourTube",
        description: `${plan} Membership - ${billingCycle}`,
        order_id: order.orderId,

        handler: async (response: any) => {
          paymentOutcomeHandled = true;

          try {
            const verification = await axiosInstance.post(
              "/subscription/verify-payment",
              response,
            );

            await refreshMembership();

            setMessage(
              verification.data.message ||
                "Subscription activated successfully.",
            );
          } catch (error: any) {
            console.error("Payment verification error:", error);

            setMessage(
              error.response?.data?.message ||
                "Payment verification failed. Check Billing History before retrying.",
            );
          } finally {
            setLoadingPlan("");
          }
        },

        prefill: {
          name: user.name || "",
          email: user.email || "",
        },

        theme: {
          color: "#2563eb",
        },

        modal: {
          ondismiss: async () => {
            if (paymentOutcomeHandled) return;

            paymentOutcomeHandled = true;

            try {
              await axiosInstance.post("/subscription/update-payment-status", {
                orderId: order.orderId,
                status: "cancelled",
              });

              setMessage("Payment cancelled. You can try again anytime.");
            } catch (error) {
              console.error("Payment cancellation update error:", error);

              setMessage(
                "Payment window closed. Status could not be confirmed. Check Billing History.",
              );
            } finally {
              setLoadingPlan("");
            }
          },
        },
      };

      const razorpay = new window.Razorpay(options);

      razorpay.on("payment.failed", async (response: any) => {
        if (paymentOutcomeHandled) return;

        paymentOutcomeHandled = true;

        console.error("Payment failed:", response.error);

        try {
          await axiosInstance.post("/subscription/update-payment-status", {
            orderId: order.orderId,
            status: "failed",
          });

          setMessage(
            response.error?.description || "Payment failed. Please try again.",
          );
        } catch (error) {
          console.error("Payment failure update error:", error);

          setMessage(
            "Payment failed, but its status could not be confirmed. Check Billing History.",
          );
        } finally {
          setLoadingPlan("");
        }
      });

      razorpay.open();
    } catch (error: any) {
      console.error("Order creation error:", error);

      setMessage(
        error.response?.data?.message ||
          "Unable to start payment. Please try again.",
      );

      setLoadingPlan("");
    }
  };

  return (
    <main className="flex-1 min-h-screen bg-background text-foreground p-6 transition-colors duration-200">
      <Script
        src="https://checkout.razorpay.com/v1/checkout.js"
        strategy="afterInteractive"
        onLoad={() => setCheckoutLoaded(true)}
        onError={() => {
          setCheckoutLoaded(false);
          setMessage("Unable to load the payment system.");
        }}
      />

      <div className="max-w-6xl mx-auto">
        <h1 className="text-3xl font-bold mb-2">YourTube Membership</h1>

        <p className="text-muted-foreground mb-3">
          Choose a plan that suits your viewing experience.
        </p>

        <p className="text-sm text-blue-600 dark:text-blue-400 mb-8">
          New memberships and plan changes are scheduled to begin after your
          current paid membership expires. No automatic renewals or deductions.
        </p>

        <section className="bg-card text-card-foreground border border-border rounded-xl p-6 mb-8">
          <h2 className="text-xl font-semibold mb-3">
            Your Current Membership
          </h2>

          {syncing ? (
            <p className="text-muted-foreground">Refreshing membership...</p>
          ) : (
            <>
              <p className="text-lg">
                Plan: <strong>{user?.subscriptionPlan || "Free"}</strong>
              </p>

              <p className="text-muted-foreground mt-2">
                Status:{" "}
                <span className={isActive ? "text-green-500 font-medium" : ""}>
                  {isActive ? "Active" : "Free"}
                </span>
              </p>

              <p className="text-muted-foreground mt-1">
                {isActive && expiryDate
                  ? `Valid until: ${expiryDate.toLocaleDateString("en-IN")}`
                  : "You are currently using the Free plan."}
              </p>

              {isActive && (
                <button
                  onClick={handleCancelSubscription}
                  disabled={cancelling || syncing || loadingPlan !== ""}
                  className="mt-5 rounded-lg border border-red-500 text-red-500 px-5 py-2 hover:bg-red-500/10 disabled:opacity-50 transition-colors"
                >
                  {cancelling ? "Cancelling..." : "Cancel Membership"}
                </button>
              )}

              {isActive && (
                <p className="text-xs text-muted-foreground mt-2">
                  Cancellation ends current premium access immediately. No
                  refunds are issued. Any already-paid queued membership will
                  still activate on its scheduled date.
                </p>
              )}
            </>
          )}
        </section>

        <div className="flex flex-wrap items-center gap-3 mb-8">
          <h2 className="font-semibold">Billing period:</h2>

          {(["Monthly", "Quarterly", "Yearly"] as BillingCycle[]).map(
            (cycle) => (
              <button
                key={cycle}
                onClick={() => setBillingCycle(cycle)}
                className={`px-4 py-2 rounded-lg border border-border transition-colors ${
                  billingCycle === cycle
                    ? "bg-foreground text-background"
                    : "bg-card text-card-foreground hover:bg-muted"
                }`}
              >
                {cycle}
              </button>
            ),
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {plans.map((plan) => (
            <div
              key={plan.name}
              className="bg-card text-card-foreground border border-border rounded-xl p-6 shadow-sm flex flex-col transition-colors"
            >
              <h2 className="text-2xl font-bold">{plan.name}</h2>

              <p className="text-muted-foreground mt-1">{plan.description}</p>

              <p className="text-3xl font-bold mt-5">
                ₹{plan.prices[billingCycle]}
                <span className="text-sm font-normal text-muted-foreground">
                  {" "}
                  / {billingCycle.toLowerCase()}
                </span>
              </p>

              <ul className="mt-6 space-y-3 flex-1">
                {plan.features.map((feature) => (
                  <li key={feature} className="text-sm">
                    ✓ {feature}
                  </li>
                ))}
              </ul>

              <button
                onClick={() => handlePurchase(plan.name)}
                disabled={syncing || cancelling || loadingPlan !== ""}
                className="w-full mt-6 rounded-lg bg-blue-600 text-white py-3 hover:bg-blue-700 disabled:opacity-50 transition-colors"
              >
                {loadingPlan === plan.name
                  ? "Processing..."
                  : isActive && user?.subscriptionPlan === plan.name
                    ? "Renew"
                    : isActive
                      ? "Schedule Plan Change"
                      : "Get Started"}
              </button>
            </div>
          ))}
        </div>

        {message && (
          <p className="mt-6 text-center text-sm text-blue-600">{message}</p>
        )}
      </div>
    </main>
  );
}

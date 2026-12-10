import React, { useEffect, useState } from "react";
import axiosInstance from "@/lib/axiosinstance";
import { useUser } from "@/lib/AuthContext";
import { Download, Mail } from "lucide-react";

type Payment = {
  _id: string;
  plan: string;
  billingCycle: string;
  amount: number;
  currency: string;
  status: string;
  paymentId?: string;
  orderId: string;
  invoiceNumber?: string;
  createdAt: string;
  subscriptionStartDate?: string;
  subscriptionExpiryDate?: string;
};

export default function BillingHistory() {
  const { user } = useUser();

  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [downloadingId, setDownloadingId] = useState("");
  const [resendingId, setResendingId] = useState("");
  const [emailMessage, setEmailMessage] = useState("");
  const [emailError, setEmailError] = useState("");

  useEffect(() => {
    const fetchBillingHistory = async () => {
      if (!user) {
        setLoading(false);
        return;
      }

      try {
        setLoading(true);

        const response = await axiosInstance.get(
          "/subscription/billing-history",
        );

        setPayments(response.data.payments || []);
      } catch (error: any) {
        console.error("Billing history error:", error);

        setError(
          error.response?.data?.message || "Unable to load billing history.",
        );
      } finally {
        setLoading(false);
      }
    };

    fetchBillingHistory();
  }, [user?._id]);

  const formatDate = (date?: string) => {
    if (!date) return "Not available";

    return new Date(date).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const downloadInvoice = async (payment: Payment) => {
    try {
      setDownloadingId(payment._id);

      const response = await axiosInstance.get(
        `/subscription/invoice/${payment._id}`,
        {
          responseType: "blob",
        },
      );

      const blob = new Blob([response.data], {
        type: "application/pdf",
      });

      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = `${payment.invoiceNumber || "invoice"}.pdf`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Invoice download error:", error);
      alert("Unable to download invoice. Please try again.");
    } finally {
      setDownloadingId("");
    }
  };

  const resendInvoice = async (payment: Payment) => {
    try {
      setResendingId(payment._id);
      setEmailMessage("");
      setEmailError("");

      const response = await axiosInstance.post(
        `/subscription/resend-invoice/${payment._id}`,
      );

      setEmailMessage(response.data.message || "Invoice sent successfully.");
    } catch (error: any) {
      console.error("Invoice resend error:", error);
      console.log(
        "Backend response:",
        JSON.stringify(error.response?.data, null, 2),
      );

      setEmailError(error.response?.data?.message || "Unable to send invoice.");
    } finally {
      setResendingId("");
    }
  };

  return (
    <main className="flex-1 p-6">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-3xl font-bold mb-2">Billing History</h1>

        <p className="text-gray-500 mb-8">
          View your membership payments and transaction details.
        </p>

        {loading ? (
          <p>Loading billing history...</p>
        ) : error ? (
          <p className="text-red-600">{error}</p>
        ) : payments.length === 0 ? (
          <div className="border rounded-xl p-8 text-center">
            <h2 className="text-xl font-semibold">No billing history</h2>

            <p className="text-gray-500 mt-2">
              Your membership transactions will appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {payments.map((payment) => (
              <div
                key={payment._id}
                className="border rounded-xl p-5 shadow-sm"
              >
                <div className="flex flex-wrap justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-bold">
                      {payment.plan} Membership
                    </h2>

                    <p className="text-gray-500 text-sm mt-1">
                      {payment.billingCycle} · {formatDate(payment.createdAt)}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-xl font-bold">₹{payment.amount}</p>

                    <span
                      className={`text-sm font-semibold ${
                        payment.status === "paid"
                          ? "text-green-600"
                          : payment.status === "failed"
                            ? "text-red-600"
                            : "text-yellow-600"
                      }`}
                    >
                      {payment.status.toUpperCase()}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-5 text-sm">
                  <p>
                    <strong>Order ID:</strong> {payment.orderId}
                  </p>

                  <p>
                    <strong>Payment ID:</strong>{" "}
                    {payment.paymentId || "Not available"}
                  </p>

                  <p>
                    <strong>Invoice number:</strong>{" "}
                    {payment.invoiceNumber || "Not generated"}
                  </p>

                  <p>
                    <strong>Currency:</strong> {payment.currency}
                  </p>

                  <p>
                    <strong>Subscription starts:</strong>{" "}
                    {formatDate(payment.subscriptionStartDate)}
                  </p>

                  <p>
                    <strong>Subscription expires:</strong>{" "}
                    {formatDate(payment.subscriptionExpiryDate)}
                  </p>
                </div>

                {payment.status === "paid" && (
                  <>
                    <div className="flex flex-wrap gap-3 mt-5">
                      <button
                        onClick={() => downloadInvoice(payment)}
                        disabled={downloadingId === payment._id}
                        className="flex items-center gap-2 px-4 py-2 rounded-lg bg-black text-white hover:bg-gray-800 disabled:opacity-50"
                      >
                        <Download size={17} />
                        {downloadingId === payment._id
                          ? "Downloading..."
                          : "Download Invoice"}
                      </button>

                      <button
                        onClick={() => resendInvoice(payment)}
                        disabled={resendingId === payment._id}
                        className="flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-400 hover:bg-gray-100 disabled:opacity-50"
                      >
                        <Mail size={17} />
                        {resendingId === payment._id
                          ? "Sending..."
                          : "Resend Invoice"}
                      </button>
                    </div>

                    {resendingId !== payment._id && emailMessage && (
                      <p className="text-green-600 text-sm mt-3">
                        {emailMessage}
                      </p>
                    )}

                    {resendingId !== payment._id && emailError && (
                      <p className="text-red-600 text-sm mt-3">{emailError}</p>
                    )}
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}

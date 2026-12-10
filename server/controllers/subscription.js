
import Razorpay from "razorpay";
import crypto from "crypto";
import mongoose from "mongoose";
import Payment from "../Modals/Payment.js";
import users from "../Modals/Auth.js";
import { sendEmail } from "../utils/sendEmail.js";
import PDFDocument from "pdfkit";

const prices = {
  Bronze: { Monthly: 49, Quarterly: 129, Yearly: 449 },
  Silver: { Monthly: 99, Quarterly: 269, Yearly: 899 },
  Gold: { Monthly: 199, Quarterly: 549, Yearly: 1799 },
};

const durations = {
  Monthly: 1,
  Quarterly: 3,
  Yearly: 12,
};

const generateInvoicePdf = (payment, user) => {
  return new Promise((resolve, reject) => {
    try {
      const invoice = new PDFDocument({
        size: "A4",
        margin: 50,
      });

      const chunks = [];

      invoice.on("data", (chunk) => chunks.push(chunk));
      invoice.on("end", () => resolve(Buffer.concat(chunks)));
      invoice.on("error", reject);

      const formatDate = (date) => {
        if (!date) return "Not available";

        return new Date(date).toLocaleString("en-IN", {
          day: "2-digit",
          month: "long",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          hour12: true,
          timeZone: "Asia/Kolkata",
        });
      };

      invoice
        .fontSize(26)
        .font("Helvetica-Bold")
        .text("YOURTUBE", { align: "center" });

      invoice.moveDown(0.5);

      invoice
        .fontSize(18)
        .text("PAYMENT INVOICE", { align: "center" });

      invoice.moveDown(2);

      invoice.fontSize(11).font("Helvetica");

      invoice.text(`Invoice Number: ${payment.invoiceNumber}`);
      invoice.text(`Invoice Date: ${formatDate(payment.createdAt)}`);

      invoice.moveDown();

      invoice.font("Helvetica-Bold").text("CUSTOMER DETAILS");
      invoice.font("Helvetica");
      invoice.text(`Name: ${user.name || "Customer"}`);
      invoice.text(`Email: ${user.email}`);

      invoice.moveDown();

      invoice.font("Helvetica-Bold").text("SUBSCRIPTION DETAILS");
      invoice.font("Helvetica");
      invoice.text(`Plan: ${payment.plan}`);
      invoice.text(`Billing Cycle: ${payment.billingCycle}`);
      invoice.text(
        `Subscription Start: ${formatDate(payment.subscriptionStartDate)}`
      );
      invoice.text(
        `Subscription Expiry: ${formatDate(payment.subscriptionExpiryDate)}`
      );

      invoice.moveDown();

      invoice.font("Helvetica-Bold").text("PAYMENT DETAILS");
      invoice.font("Helvetica");
      invoice.text(`Order ID: ${payment.orderId}`);
      invoice.text(`Payment ID: ${payment.paymentId}`);
      invoice.text(`Payment Status: ${payment.status.toUpperCase()}`);
      invoice.text(`Currency: ${payment.currency}`);

      invoice.moveDown();

      invoice
        .fontSize(16)
        .font("Helvetica-Bold")
        .text(`Total Paid: ${payment.currency} ${payment.amount.toFixed(2)}`);

      invoice.moveDown(3);

      invoice
        .fontSize(10)
        .font("Helvetica")
        .text("Thank you for choosing YourTube!", {
          align: "center",
        });

      invoice.text("This is a computer-generated payment invoice.", {
        align: "center",
      });

      invoice.end();
    } catch (error) {
      reject(error);
    }
  });
};




export const sendPaymentReceipt = async (paymentId, forceResend = false) => {
  const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);

  const allowedStatuses = forceResend
  ? ["pending", "failed", "sent", "not_required"]
  : ["pending", "failed"];

  const payment = await Payment.findOneAndUpdate(
    {
      _id: paymentId,
      status: "paid",
     $or: [
  { emailStatus: { $in: allowedStatuses } },
  ...(forceResend ? [{ emailStatus: { $exists: false } }] : []),
  {
    emailStatus: "sending",
    emailSendingAt: { $lt: fiveMinutesAgo },
  },
],
    },
    {
      $set: {
        emailStatus: "sending",
        emailSendingAt: new Date(),
        emailLastError: "",
      },
    },
    { new: true }
  );

  if (!payment) {
    return {
      success: false,
      message: "Invoice is already being sent or cannot be sent.",
    };
  }

  try {
    const user = await users.findById(payment.userId);

    if (!user?.email) {
      throw new Error("Customer email address not found");
    }

    const startDate = payment.subscriptionStartDate.toLocaleDateString(
      "en-IN",
      { timeZone: "Asia/Kolkata" }
    );

    const expiryDate = payment.subscriptionExpiryDate.toLocaleDateString(
      "en-IN",
      { timeZone: "Asia/Kolkata" }
    );

    const pdfBuffer = await generateInvoicePdf(payment, user);

    await sendEmail(
      user.email,
      "YourTube Subscription Payment Successful",
      `
        <h2>Payment Successful!</h2>
        <p>Thank you for subscribing to YourTube.</p>
        <h3>Payment Details</h3>
        <p><strong>Plan:</strong> ${payment.plan}</p>
        <p><strong>Billing Cycle:</strong> ${payment.billingCycle}</p>
        <p><strong>Amount:</strong> ${payment.currency} ${payment.amount}</p>
        <p><strong>Invoice Number:</strong> ${payment.invoiceNumber}</p>
        <p><strong>Payment ID:</strong> ${payment.paymentId}</p>
        <p><strong>Start Date:</strong> ${startDate}</p>
        <p><strong>Expiry Date:</strong> ${expiryDate}</p>
        <p>Your PDF invoice is attached to this email.</p>
      `,
      [
        {
          filename: `${payment.invoiceNumber || "invoice"}.pdf`,
          content: pdfBuffer.toString("base64"),
          contentType: "application/pdf",
        },
      ]
    );

    await Payment.updateOne(
      { _id: payment._id, emailStatus: "sending" },
      {
        $set: {
          emailStatus: "sent",
          emailSentAt: new Date(),
          emailLastError: "",
        },
        $unset: { emailSendingAt: 1 },
      }
    );

    return { success: true };
  } catch (error) {
    console.error("Receipt email failed:", error);

    await Payment.updateOne(
      { _id: payment._id, emailStatus: "sending" },
      {
        $set: {
          emailStatus: "failed",
          emailLastError: error.message,
        },
        $unset: { emailSendingAt: 1 },
      }
    );

    return {
      success: false,
      message: error.message || "Invoice email failed",
    };
  }
};

export const resendInvoice = async (req, res) => {
  try {
    const { paymentId } = req.params;

    if (!mongoose.isValidObjectId(paymentId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment ID",
      });
    }

    const payment = await Payment.findOne({
      _id: paymentId,
      userId: req.user._id,
      status: "paid",
    });

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Paid invoice not found",
      });
    }

    const result = await sendPaymentReceipt(paymentId, true);

    if (!result?.success) {
      return res.status(400).json({
        success: false,
        message: result?.message || "Unable to resend invoice",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Invoice sent successfully to your registered email",
    });
  } catch (error) {
    console.error("Resend invoice error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to resend invoice",
    });
  }
};



const getRazorpay = () => {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    throw new Error("Razorpay credentials are missing");
  }

  return new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });
};

const addMonths = (date, months) => {
  const result = new Date(date);
  const day = result.getUTCDate();

  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + months);

  const lastDay = new Date(
    Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)
  ).getUTCDate();

  result.setUTCDate(Math.min(day, lastDay));

  return result;
};

export const syncSubscription = async (userId, session = null) => {
  const now = new Date();

  let userQuery = users.findById(userId);

  let paymentsQuery = Payment.find({
    userId,
    status: "paid",
    accessCancelled: { $ne: true },
    subscriptionExpiryDate: { $gt: now },
  }).sort({ subscriptionStartDate: 1, createdAt: 1 });

  if (session) {
    userQuery = userQuery.session(session);
    paymentsQuery = paymentsQuery.session(session);
  }

  const user = await userQuery;

  if (!user) {
    throw new Error("User not found");
  }

  const payments = await paymentsQuery;

  const currentPayment = payments.find(
    (payment) =>
      payment.subscriptionStartDate <= now &&
      payment.subscriptionExpiryDate > now
  );

  if (currentPayment) {
    user.subscriptionPlan = currentPayment.plan;
    user.subscriptionStartDate = currentPayment.subscriptionStartDate;
    user.subscriptionExpiryDate = currentPayment.subscriptionExpiryDate;
  } else {
    user.subscriptionPlan = "Free";
    user.subscriptionStartDate = now;
    user.subscriptionExpiryDate = null;
  }

  await user.save(session ? { session } : {});

  return user;
};

export const createOrder = async (req, res) => {
  try {
    const { plan, billingCycle } = req.body;

    if (!prices[plan] || !durations[billingCycle]) {
      return res.status(400).json({
        message: "Invalid subscription plan or billing cycle",
      });
    }

    const existingPendingPayment = await Payment.findOne({
      userId: req.user._id,
      status: "created",
    }).sort({ createdAt: -1 });

    if (existingPendingPayment) {
      return res.status(409).json({
        message:
          "You already have a pending payment. Please complete it or wait for it to expire before creating another order.",
        orderId: existingPendingPayment.orderId,
      });
    }

    const amount = prices[plan][billingCycle];

    const receipt = `sub_${Date.now()}_${crypto
      .randomBytes(8)
      .toString("hex")}`;

    const razorpay = getRazorpay();

    const order = await razorpay.orders.create({
      amount: amount * 100,
      currency: "INR",
      receipt,
      notes: {
        userId: req.user._id.toString(),
        plan,
        billingCycle,
      },
    });

    await Payment.create({
      userId: req.user._id,
      orderId: order.id,
      plan,
      billingCycle,
      amount,
      currency: "INR",
      status: "created",
    });

    return res.status(201).json({
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      key: process.env.RAZORPAY_KEY_ID,
    });
  } catch (error) {
    console.error("Create order error:", error);

    return res.status(500).json({
      message: "Unable to create payment order",
    });
  }
};


export const verifyPayment = async (req, res) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({
        message: "Payment verification details are missing",
      });
    }

    const paymentRecord = await Payment.findOne({
      orderId: razorpay_order_id,
      userId: req.user._id,
    });

    if (!paymentRecord) {
      return res.status(404).json({
        message: "Payment order not found",
      });
    }

    const expectedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    if (
      !/^[a-f0-9]{64}$/i.test(razorpay_signature) ||
      !crypto.timingSafeEqual(
        Buffer.from(expectedSignature, "hex"),
        Buffer.from(razorpay_signature, "hex")
      )
    ) {
      return res.status(400).json({
        message: "Invalid payment signature",
      });
    }

    if (paymentRecord.status === "paid") {
  await sendPaymentReceipt(paymentRecord._id);

  return res.status(200).json({
    message: "Payment already verified",
    plan: paymentRecord.plan,
    expiryDate: paymentRecord.subscriptionExpiryDate,
  });
}
    if (paymentRecord.status !== "created") {
      return res.status(400).json({
        message: "This payment cannot be verified",
      });
    }

    const razorpay = getRazorpay();

    const razorpayPayment = await razorpay.payments.fetch(
      razorpay_payment_id
    );

    if (
      razorpayPayment.order_id !== razorpay_order_id ||
      razorpayPayment.amount !== paymentRecord.amount * 100 ||
      razorpayPayment.currency !== paymentRecord.currency ||
      razorpayPayment.status !== "captured"
    ) {
      return res.status(400).json({
        message: "Payment is not successfully captured",
      });
    }

    const session = await mongoose.startSession();
    let result;

    try {
      await session.withTransaction(async () => {
        const currentPayment = await Payment.findOne({
          _id: paymentRecord._id,
          status: "created",
        }).session(session);

        if (!currentPayment) {
          const existingPayment = await Payment.findById(
            paymentRecord._id
          ).session(session);

          if (existingPayment?.status === "paid") {
            result = {
              alreadyProcessed: true,
              plan: existingPayment.plan,
              expiryDate: existingPayment.subscriptionExpiryDate,
            };
            return;
          }

          throw new Error("Payment is no longer available");
        }

        const user = await users.findById(req.user._id).session(session);

        if (!user) {
          throw new Error("User not found");
        }

        const now = new Date();

        const previousPayments = await Payment.find({
          userId: user._id,
          status: "paid",
          accessCancelled: { $ne: true },
          subscriptionExpiryDate: { $gt: now },
        })
          .sort({ subscriptionExpiryDate: -1 })
          .session(session);

        const lastExpiry = previousPayments.reduce(
          (latest, payment) =>
            payment.subscriptionExpiryDate > latest
              ? payment.subscriptionExpiryDate
              : latest,
          now
        );

        const startDate = new Date(lastExpiry);

        const expiryDate = addMonths(
          startDate,
          durations[currentPayment.billingCycle]
        );

        currentPayment.paymentId = razorpay_payment_id;
        currentPayment.invoiceNumber =
          `INV-${Date.now()}-${crypto
            .randomBytes(3)
            .toString("hex")
            .toUpperCase()}`;
        currentPayment.status = "paid";
        currentPayment.subscriptionStartDate = startDate;
        currentPayment.subscriptionExpiryDate = expiryDate;
        currentPayment.emailStatus = "pending";

        await currentPayment.save({ session });

        await syncSubscription(user._id, session);

        result = {
          alreadyProcessed: false,
          plan: currentPayment.plan,
          billingCycle: currentPayment.billingCycle,
          amount: currentPayment.amount,
          currency: currentPayment.currency,
          invoiceNumber: currentPayment.invoiceNumber,
          startDate,
          expiryDate,
          email: user.email,
        };
      });
    } finally {
      await session.endSession();
    }

    await sendPaymentReceipt(paymentRecord._id);

    return res.status(200).json({
      message: result.alreadyProcessed
        ? "Payment already verified"
        : "Subscription activated successfully",
      plan: result.plan,
      expiryDate: result.expiryDate,
    });
  } catch (error) {
    console.error("Payment verification error:", error);

    return res.status(500).json({
      message: "Payment verification failed",
    });
  }
};


export const getBillingHistory = async (req, res) => {
  try {
    const payments = await Payment.find({
      userId: req.user._id,
    }).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      payments,
    });
  } catch (error) {
    console.error("Billing history error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch billing history",
    });
  }
};

export const downloadInvoice = async (req, res) => {
  try {
    const { paymentId } = req.params;

    if (!mongoose.isValidObjectId(paymentId)) {
      return res.status(400).json({
        message: "Invalid payment ID",
      });
    }

    const payment = await Payment.findOne({
      _id: paymentId,
      userId: req.user._id,
      status: "paid",
    });

    if (!payment) {
      return res.status(404).json({
        message: "Paid invoice not found",
      });
    }

    const invoice = new PDFDocument({
      size: "A4",
      margin: 50,
    });

    const filename = `${payment.invoiceNumber || "invoice"}.pdf`;

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${filename}"`
    );

    invoice.pipe(res);

    const formatDate = (date) => {
      if (!date) return "Not available";

      return new Date(date).toLocaleString("en-IN", {
        day: "2-digit",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
        timeZone: "Asia/Kolkata",
      });
    };

    invoice
      .fontSize(26)
      .font("Helvetica-Bold")
      .text("YOURTUBE", { align: "center" });

    invoice.moveDown(0.5);

    invoice
      .fontSize(18)
      .text("PAYMENT INVOICE", { align: "center" });

    invoice.moveDown(2);

    invoice.fontSize(11).font("Helvetica");

    invoice.text(`Invoice Number: ${payment.invoiceNumber}`);
    invoice.text(`Invoice Date: ${formatDate(payment.createdAt)}`);

    invoice.moveDown();

    invoice.font("Helvetica-Bold").text("CUSTOMER DETAILS");
    invoice.font("Helvetica");
    invoice.text(`Name: ${req.user.name || "Customer"}`);
    invoice.text(`Email: ${req.user.email}`);

    invoice.moveDown();

    invoice.font("Helvetica-Bold").text("SUBSCRIPTION DETAILS");
    invoice.font("Helvetica");
    invoice.text(`Plan: ${payment.plan}`);
    invoice.text(`Billing Cycle: ${payment.billingCycle}`);
    invoice.text(
      `Subscription Start: ${formatDate(payment.subscriptionStartDate)}`
    );
    invoice.text(
      `Subscription Expiry: ${formatDate(payment.subscriptionExpiryDate)}`
    );

    invoice.moveDown();

    invoice.font("Helvetica-Bold").text("PAYMENT DETAILS");
    invoice.font("Helvetica");
    invoice.text(`Order ID: ${payment.orderId}`);
    invoice.text(`Payment ID: ${payment.paymentId}`);
    invoice.text(`Payment Status: ${payment.status.toUpperCase()}`);
    invoice.text(`Currency: ${payment.currency}`);

    invoice.moveDown();

    invoice
      .fontSize(16)
      .font("Helvetica-Bold")
      .text(`Total Paid: ${payment.currency} ${payment.amount.toFixed(2)}`);

    invoice.moveDown(3);

    invoice
      .fontSize(10)
      .font("Helvetica")
      .text("Thank you for choosing YourTube!", {
        align: "center",
      });

    invoice.text("This is a computer-generated payment invoice.", {
      align: "center",
    });

    invoice.end();
  } catch (error) {
    console.error("Invoice generation error:", error);

    if (!res.headersSent) {
      return res.status(500).json({
        message: "Unable to generate invoice",
      });
    }

    res.destroy(error);
  }
};

export const updatePaymentStatus = async (req, res) => {
  try {
    const { orderId, status } = req.body;

    if (!orderId || !["failed", "cancelled"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment status details",
      });
    }

    const payment = await Payment.findOne({
      orderId,
      userId: req.user._id,
    });

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Payment order not found",
      });
    }

    if (payment.status === "paid") {
      return res.status(409).json({
        success: false,
        message: "This payment has already been completed",
      });
    }

    if (payment.status !== "created") {
      return res.status(200).json({
        success: true,
        message: `Payment is already ${payment.status}`,
      });
    }

    const razorpay = getRazorpay();

    const razorpayPayments = await razorpay.orders.fetchPayments(orderId);

    const capturedPayment = razorpayPayments.items?.find(
      (item) =>
        item.status === "captured" &&
        item.order_id === orderId
    );

    if (capturedPayment) {
      return res.status(409).json({
        success: false,
        message: "A captured payment cannot be marked as failed or cancelled",
      });
    }

    const pendingPayment = razorpayPayments.items?.find(
      (item) =>
        item.status === "authorized" &&
        item.order_id === orderId
    );

    if (pendingPayment) {
      return res.status(409).json({
        success: false,
        message: "Payment is still being processed. Please check again.",
      });
    }

    payment.status = status;
    await payment.save();

    return res.status(200).json({
      success: true,
      message: `Payment marked as ${status}`,
    });
  } catch (error) {
    console.error("Update payment status error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update payment status",
    });
  }
};

export const recoverPayment = async (req, res) => {
  try {
    const { orderId } = req.body;

    if (!orderId) {
      return res.status(400).json({
        success: false,
        message: "Order ID is required",
      });
    }

    const paymentRecord = await Payment.findOne({
      orderId,
      userId: req.user._id,
    });

    if (!paymentRecord) {
      return res.status(404).json({
        success: false,
        message: "Payment order not found",
      });
    }

   if (paymentRecord.status === "paid") {
  await sendPaymentReceipt(paymentRecord._id);

  return res.status(200).json({
    success: true,
    recovered: true,
    message: "Payment already verified",
    plan: paymentRecord.plan,
    expiryDate: paymentRecord.subscriptionExpiryDate,
  });
}

    if (paymentRecord.status !== "created") {
      return res.status(200).json({
        success: false,
        recovered: false,
        message: `Payment cannot be recovered. Current status: ${paymentRecord.status}`,
      });
    }

    const razorpay = getRazorpay();

    const razorpayPayments =
      await razorpay.orders.fetchPayments(orderId);

    const paymentItems = razorpayPayments.items || [];

    const matchingPayments = paymentItems.filter(
      (item) =>
        item.order_id === orderId &&
        item.amount === paymentRecord.amount * 100 &&
        item.currency === paymentRecord.currency
    );

    const matchingPayment =
      matchingPayments.find((item) => item.status === "captured") ||
      matchingPayments.find((item) => item.status === "authorized") ||
      matchingPayments.find((item) => item.status === "failed");

    if (matchingPayment?.status === "captured") {
      const recoverySignature = crypto
        .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
        .update(`${orderId}|${matchingPayment.id}`)
        .digest("hex");

      const originalJson = res.json.bind(res);

      res.json = (data) => {
        return originalJson({
          ...data,
          recovered:
            data.message === "Subscription activated successfully" ||
            data.message === "Payment already verified",
        });
      };

      return verifyPayment(
        {
          ...req,
          body: {
            razorpay_order_id: orderId,
            razorpay_payment_id: matchingPayment.id,
            razorpay_signature: recoverySignature,
          },
        },
        res
      );
    }

    if (matchingPayment?.status === "failed") {
      paymentRecord.status = "failed";
      await paymentRecord.save();

      return res.status(200).json({
        success: false,
        recovered: false,
        message: "Payment was marked as failed",
      });
    }

    if (matchingPayment?.status === "authorized") {
      return res.status(200).json({
        success: false,
        recovered: false,
        message: "Payment is authorized but not yet captured",
      });
    }

    const expiryTime = 30 * 60 * 1000;
    const orderAge = Date.now() - paymentRecord.createdAt.getTime();

    if (!matchingPayment && orderAge >= expiryTime) {
      paymentRecord.status = "cancelled";
      await paymentRecord.save();

      return res.status(200).json({
        success: false,
        recovered: false,
        message: "Unpaid order expired and was cancelled",
      });
    }

    return res.status(200).json({
      success: false,
      recovered: false,
      message: "No captured payment found for this order",
    });
  } catch (error) {
    console.error("Payment recovery error:", error);

    return res.status(500).json({
      success: false,
      recovered: false,
      message: "Unable to recover payment. Please try again.",
    });
  }
};

export const cancelSubscription = async (req, res) => {
  const session = await mongoose.startSession();

  try {
    let result;

    await session.withTransaction(async () => {
      const now = new Date();

      const activePayment = await Payment.findOne({
        userId: req.user._id,
        status: "paid",
        accessCancelled: { $ne: true },
        subscriptionStartDate: { $lte: now },
        subscriptionExpiryDate: { $gt: now },
      })
        .sort({ subscriptionExpiryDate: -1 })
        .session(session);

      if (!activePayment) {
        result = {
          status: 404,
          body: {
            success: false,
            message: "No active subscription found",
          },
        };
        return;
      }

      activePayment.accessCancelled = true;
      activePayment.cancelledAt = now;

      await activePayment.save({ session });

      const user = await syncSubscription(req.user._id, session);

      result = {
        status: 200,
        body: {
          success: true,
          message: "Subscription access cancelled successfully",
          plan: user.subscriptionPlan,
        },
      };
    });

    return res.status(result.status).json(result.body);
  } catch (error) {
    console.error("Cancel subscription error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to cancel subscription",
    });
  } finally {
    await session.endSession();
  }
};

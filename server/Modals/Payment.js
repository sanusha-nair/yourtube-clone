
import mongoose from "mongoose";

const paymentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "user",
      required: true,
    },

    orderId: {
      type: String,
      required: true,
      unique: true,
    },

    paymentId: {
      type: String,
      unique: true,
      sparse: true,
    },

    invoiceNumber: {
      type: String,
      unique: true,
      sparse: true,
    },

    plan: {
      type: String,
      enum: ["Bronze", "Silver", "Gold"],
      required: true,
    },

    billingCycle: {
      type: String,
      enum: ["Monthly", "Quarterly", "Yearly"],
      required: true,
    },

    amount: {
      type: Number,
      required: true,
    },

    currency: {
      type: String,
      default: "INR",
    },

    status: {
      type: String,
      enum: ["created", "paid", "failed", "cancelled"],
      default: "created",
    },

    emailStatus: {
      type: String,
      enum: ["not_required", "pending", "sending", "sent", "failed"],
      default: "not_required",
    },

    emailSentAt: {
      type: Date,
      default: null,
    },
    emailSendingAt: {
  type: Date,
  default: null,
},

    emailLastError: {
      type: String,
      default: "",
    },

    accessCancelled: {
      type: Boolean,
      default: false,
    },

    cancelledAt: {
      type: Date,
      default: null,
    },

    subscriptionStartDate: {
      type: Date,
      default: null,
    },

    subscriptionExpiryDate: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

export default mongoose.model("payment", paymentSchema);

import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 80 },
    message: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ["Campus Safety Announcement", "Emergency Alert", "Weather Advisory"],
      required: true,
    },
    priority: {
      type: String,
      enum: ["Normal", "Urgent", "Critical"],
      default: "Normal",
    },
    audience: {
      type: [String],
      enum: ["all", "students", "faculty"],
      default: ["all"],
    },
    status: { type: String, enum: ["draft", "sent"], default: "sent" },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "users",
      required: true,
    },
  },
  { timestamps: true },
);

notificationSchema.index({ createdAt: -1 });

const notificationModel =
  mongoose.models.notifications ||
  mongoose.model("notifications", notificationSchema);

export default notificationModel;
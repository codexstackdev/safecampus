import mongoose from "mongoose";

const updateSchema = new mongoose.Schema({
  message: { type: String, required: true, trim: true },
  author: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "users",
    required: true,
  },
  createdAt: { type: Date, default: Date.now },
});

const incidentSchema = new mongoose.Schema(
  {
    emergencyId: { type: String, required: true, unique: true },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "categories",
      required: true,
    },
    location: { type: String, required: true, trim: true },
    buildingId: { type: Number, min: 1, max: 45 },
    photoPath: { type: String },
    description: { type: String, required: true, trim: true },
    reporter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "users",
      required: true,
    },
    status: {
      type: String,
      enum: ["reported", "acknowledged", "responding", "resolved"],
      default: "reported",
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "users",
      default: null,
    },
    updates: { type: [updateSchema], default: [] },
    acknowledgedAt: { type: Date },
    resolvedAt: { type: Date },
  },
  { timestamps: true },
);

incidentSchema.index({ createdAt: -1 });

if (mongoose.models.incidents && (!mongoose.models.incidents.schema.path("buildingId") ||
    !mongoose.models.incidents.schema.path("photoPath"))) {
  mongoose.deleteModel("incidents");
}

const incidentModel =
  mongoose.models.incidents || mongoose.model("incidents", incidentSchema);

export default incidentModel;
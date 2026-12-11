const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  task: { type: mongoose.Schema.Types.ObjectId, ref: "Task", default: null },
  project: { type: mongoose.Schema.Types.ObjectId, ref: "Project", default: null },
  type: {
    type: String,
    enum: ["project-assigned", "project-updated", "task-assigned", "status-changed", "task-updated", "deadline-approaching", "task-overdue", "team-assigned", "team-announcement"],
    required: true
  },
  message: { type: String, required: true, trim: true, maxlength: 300 },
  dedupeKey: { type: String, unique: true, sparse: true },
  readAt: { type: Date, default: null }
}, { timestamps: true });

notificationSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model("Notification", notificationSchema);

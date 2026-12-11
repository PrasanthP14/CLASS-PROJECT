const mongoose = require("mongoose");
const { randomUUID } = require("crypto");

const taskSchema = new mongoose.Schema({
  taskId: { type: String, default: randomUUID, immutable: true },
  title: { type: String, required: true, trim: true, maxlength: 120 },
  project: { type: mongoose.Schema.Types.ObjectId, ref: "Project", required: true, index: true },
  description: { type: String, trim: true, default: "", maxlength: 1000 },
  assignee: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  startDate: { type: Date },
  dueDate: { type: Date, required: true },
  priority: { type: String, enum: ["Low", "Medium", "High"], default: "Medium" },
  status: { type: String, enum: ["Todo", "Pending", "In Progress", "Review", "Completed"], default: "Todo" }
}, { timestamps: true });

taskSchema.index({ assignee: 1, dueDate: 1 });
taskSchema.index({ createdBy: 1, dueDate: 1 });

module.exports = mongoose.model("Task", taskSchema);


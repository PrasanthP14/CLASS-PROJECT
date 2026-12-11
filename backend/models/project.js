const mongoose = require("mongoose");
const { randomUUID } = require("crypto");

const projectSchema = new mongoose.Schema({
  projectId: { type: String, default: () => `PRJ-${randomUUID().slice(0, 8).toUpperCase()}`, unique: true },
  name: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, trim: true, default: "", maxlength: 2000 },
  manager: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  team: { type: mongoose.Schema.Types.ObjectId, ref: "Team", default: null, index: true },
  teamMembers: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  priority: { type: String, enum: ["Low", "Medium", "High"], default: "Medium" },
  status: {
    type: String,
    enum: ["Planning", "In Progress", "Active", "On Hold", "Completed", "Cancelled"],
    default: "Planning"
  },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }
}, { timestamps: true });

projectSchema.index({ createdBy: 1, startDate: 1 });
projectSchema.index({ teamMembers: 1 });

module.exports = mongoose.model("Project", projectSchema);

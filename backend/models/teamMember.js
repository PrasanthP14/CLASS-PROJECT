const mongoose = require("mongoose");

const teamMemberSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  teamOwner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true }
}, { timestamps: true });

teamMemberSchema.index({ user: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model("TeamMember", teamMemberSchema, "project_team_members");

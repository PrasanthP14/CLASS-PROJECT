const mongoose = require("mongoose");

const teamMemberSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  role: { type: String, trim: true, default: "Member", maxlength: 60 },
  joinedAt: { type: Date, default: Date.now }
}, { _id: false });

const teamSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  description: { type: String, trim: true, default: "", maxlength: 1000 },
  logo: { type: String, trim: true, default: "", maxlength: 500 },
  status: { type: String, enum: ["Active", "Archived"], default: "Active" },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  leader: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  members: {
    type: [teamMemberSchema],
    validate: {
      validator: members => new Set(members.map(member => String(member.user))).size === members.length,
      message: "Team members cannot contain duplicates"
    }
  }
}, { timestamps: true });

teamSchema.index({ owner: 1, name: 1 }, { unique: true });
teamSchema.index({ "members.user": 1 });

module.exports = mongoose.model("Team", teamSchema);

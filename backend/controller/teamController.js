const bcrypt = require("bcrypt");
const mongoose = require("mongoose");
const User = require("../models/user");
const TeamMember = require("../models/teamMember");
const Project = require("../models/project");
const Task = require("../models/task");
const { GetObjectCommand } = require("@aws-sdk/client-s3");
const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");
const s3 = require("../config/s3");

const getTeamMembers = async (req, res, next) => {
  try {
    const members = await TeamMember.find({ teamOwner: req.user.id })
      .populate("user", "name email role isActive designation department contactNumber availability profilePhotoKey")
      .sort({ createdAt: -1 });
    const userIds = members.map(member => member.user?._id).filter(Boolean);
    const [tasks, projects] = await Promise.all([
      Task.aggregate([
        { $match: { assignee: { $in: userIds } } },
        { $group: { _id: { assignee: "$assignee", status: "$status" }, count: { $sum: 1 } } }
      ]),
      Project.aggregate([
        { $match: { teamMembers: { $in: userIds } } },
        { $unwind: "$teamMembers" },
        { $match: { teamMembers: { $in: userIds } } },
        { $group: { _id: "$teamMembers", count: { $sum: 1 } } }
      ])
    ]);
    const taskCounts = new Map();
    for (const row of tasks) {
      const userId = String(row._id.assignee);
      const counts = taskCounts.get(userId) || { total: 0, statuses: {} };
      counts.total += row.count;
      counts.statuses[row._id.status] = row.count;
      taskCounts.set(userId, counts);
    }
    const projectCounts = new Map(projects.map(row => [String(row._id), row.count]));
    const data = await Promise.all(members.filter(member => member.user).map(async member => {
      const result = {
        ...member.toObject(),
        taskCount: taskCounts.get(String(member.user._id))?.total || 0,
        taskStatusCounts: taskCounts.get(String(member.user._id))?.statuses || {},
        projectCount: projectCounts.get(String(member.user._id)) || 0
      };
      if (result.user.profilePhotoKey) {
        result.user.avatarUrl = await getSignedUrl(s3, new GetObjectCommand({
          Bucket: process.env.AWS_S3_BUCKET_NAME,
          Key: result.user.profilePhotoKey
        }), { expiresIn: 3600 });
      }
      delete result.user.profilePhotoKey;
      return result;
    }));
    res.status(200).json({
      success: true,
      data
    });
  } catch (error) {
    next(error);
  }
};

const createTeamMember = async (req, res, next) => {
  try {
    const { name, email, password, designation, department = "", contactNumber = "", availability = "Available" } = req.body || {};
    if (![name, email, password, designation].every(value => typeof value === "string" && value.trim())) {
      return res.status(400).json({ success: false, message: "Name, email, password, and designation are required" });
    }
    if (password.length < 8) {
      return res.status(400).json({ success: false, message: "Password must contain at least 8 characters" });
    }
    const normalizedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({ success: false, message: "Enter a valid email address" });
    }
    if (await User.exists({ email: normalizedEmail })) {
      return res.status(409).json({ success: false, message: "Email already exists" });
    }
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: await bcrypt.hash(password, 10),
      role: "user",
      teamOwner: req.user.id,
      designation,
      department,
      contactNumber,
      availability
    });
    const member = await TeamMember.create({
      user: user._id,
      teamOwner: req.user.id
    });
    res.status(201).json({
      success: true,
      data: {
        ...member.toObject(),
        user: { _id: user._id, name: user.name, email: user.email, role: user.role, isActive: user.isActive }
      }
    });
  } catch (error) {
    next(error);
  }
};

const updateTeamMember = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid team member ID" });
    }
    const member = await TeamMember.findOne({ _id: req.params.id, teamOwner: req.user.id });
    if (!member) return res.status(404).json({ success: false, message: "Team member not found" });
    const user = await User.findOne({ _id: member.user, teamOwner: req.user.id });
    if (!user || !user.isActive) return res.status(404).json({ success: false, message: "Team member account not found" });

    const { name, email, designation, department, contactNumber, availability } = req.body || {};
    if (name !== undefined) user.name = name;
    if (email !== undefined) user.email = email;
    if (designation !== undefined) user.designation = designation;
    if (department !== undefined) user.department = department;
    if (contactNumber !== undefined) user.contactNumber = contactNumber;
    if (availability !== undefined) user.availability = availability;
    await user.save();
    res.status(200).json({
      success: true,
      data: {
        ...member.toObject(),
        user: { _id: user._id, name: user.name, email: user.email, role: user.role, isActive: user.isActive }
      }
    });
  } catch (error) {
    next(error);
  }
};

const deleteTeamMember = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid team member ID" });
    }
    const member = await TeamMember.findOne({ _id: req.params.id, teamOwner: req.user.id });
    if (!member) return res.status(404).json({ success: false, message: "Team member not found" });
    const user = await User.findOne({ _id: member.user, teamOwner: req.user.id });
    if (!user) return res.status(404).json({ success: false, message: "Team member account not found" });

    await Promise.all([
      Task.updateMany({ assignee: user._id }, { $set: { assignee: null } }),
      Project.updateMany(
        { createdBy: req.user.id },
        { $pull: { teamMembers: user._id } }
      ),
      Project.updateMany(
        { createdBy: req.user.id, manager: user._id },
        { $set: { manager: req.user.id } }
      )
    ]);
    user.isActive = false;
    await Promise.all([user.save(), member.deleteOne()]);
    res.status(200).json({ success: true, message: "Team member deactivated and access removed" });
  } catch (error) {
    next(error);
  }
};

module.exports = { getTeamMembers, createTeamMember, updateTeamMember, deleteTeamMember };

const mongoose = require("mongoose");
const Team = require("../models/team");
const TeamMember = require("../models/teamMember");
const Project = require("../models/project");
const Task = require("../models/task");
const Notification = require("../models/notification");
const CollaborationActivity = require("../models/collaborationActivity");
const TaskActivity = require("../models/taskActivity");
const { GetObjectCommand } = require("@aws-sdk/client-s3");
const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");
const s3 = require("../config/s3");

const memberFields = "name email role designation department availability profilePhotoKey";
const isAdmin = req => req.user.role === "admin";
const teamAccessFilter = user => user.role === "admin"
  ? { owner: user.id }
  : { "members.user": user.id };

const validateWorkspaceMembers = async (ids, ownerId) => {
  if (!Array.isArray(ids) || ids.some(id => typeof id !== "string" && !mongoose.isValidObjectId(id))) return null;
  const uniqueIds = [...new Set(ids.map(String))];
  if (uniqueIds.some(id => !mongoose.isValidObjectId(id))) return null;
  const [users, roster] = await Promise.all([
    User.find({
      _id: { $in: uniqueIds },
      role: "user",
      isActive: true,
      $or: [{ teamOwner: null }, { teamOwner: ownerId }]
    }).select("_id"),
    TeamMember.find({ user: { $in: uniqueIds } }).select("user teamOwner")
  ]);
  if (users.length !== uniqueIds.length || roster.some(member => String(member.teamOwner) !== String(ownerId))) return null;
  return uniqueIds;
};

const ensureWorkspaceRoster = async (ids, ownerId) => {
  if (!ids.length) return;
  await Promise.all([
    TeamMember.bulkWrite(ids.map(user => ({
      updateOne: {
        filter: { user },
        update: { $setOnInsert: { user, teamOwner: ownerId } },
        upsert: true
      }
    }))),
    User.updateMany(
      { _id: { $in: ids }, teamOwner: null },
      { $set: { teamOwner: ownerId } }
    )
  ]);
};

const populateTeam = query => query
  .populate("leader", memberFields)
  .populate("members.user", memberFields);

const serializeTeam = async query => {
  const team = await query;
  if (!team) return null;
  const data = team.toObject();
  const users = [data.leader, ...data.members.map(member => member.user)].filter(Boolean);
  await Promise.all(users.map(async user => {
    if (user.profilePhotoKey) {
      user.avatarUrl = await getSignedUrl(s3, new GetObjectCommand({
        Bucket: process.env.AWS_S3_BUCKET_NAME,
        Key: user.profilePhotoKey
      }), { expiresIn: 3600 });
    }
    delete user.profilePhotoKey;
  }));
  return data;
};

const getTeams = async (req, res, next) => {
  try {
    const populatedTeams = await populateTeam(Team.find(teamAccessFilter(req.user)).sort({ updatedAt: -1 }));
    const teams = await Promise.all(populatedTeams.map(team => serializeTeam(team)));
    res.status(200).json({ success: true, data: teams });
  } catch (error) {
    next(error);
  }
};

const getAvailableUsers = async (req, res, next) => {
  try {
    const users = await User.find({
      role: "user",
      isActive: true,
      $or: [{ teamOwner: null }, { teamOwner: req.user.id }]
    }).select("name email role designation").sort({ name: 1, email: 1 });
    res.status(200).json({ success: true, data: users });
  } catch (error) {
    next(error);
  }
};

const createTeam = async (req, res, next) => {
  try {
    const { name, description = "", logo = "", leader, members = [] } = req.body || {};
    if (typeof name !== "string" || !name.trim()) {
      return res.status(400).json({ success: false, message: "Team name is required" });
    }
    if (typeof description !== "string" || description.length > 1000) {
      return res.status(400).json({ success: false, message: "Description must be at most 1000 characters" });
    }
    if (logo && (typeof logo !== "string" || !/^https?:\/\//i.test(logo) || logo.length > 500)) {
      return res.status(400).json({ success: false, message: "Team logo must be a valid HTTP(S) URL" });
    }
    const selectedIds = await validateWorkspaceMembers(members, req.user.id);
    if (!selectedIds) return res.status(400).json({ success: false, message: "Select active members from your workspace" });
    if (!mongoose.isValidObjectId(leader) || !selectedIds.includes(String(leader))) {
      return res.status(400).json({ success: false, message: "Team leader must be one of the selected members" });
    }
    const team = await Team.create({
      name: name.trim(),
      description: description.trim(),
      logo: logo.trim(),
      owner: req.user.id,
      leader,
      members: selectedIds.map(user => ({ user, role: String(user) === String(leader) ? "Leader" : "Member" }))
    });
    await ensureWorkspaceRoster(selectedIds, req.user.id);
    const populated = await serializeTeam(populateTeam(Team.findById(team._id)));
    await Promise.all(selectedIds.filter(userId => String(userId) !== String(req.user.id)).map(userId => Notification.updateOne(
      { dedupeKey: `team:${team._id}:${userId}` },
      { $setOnInsert: { user: userId, type: "team-assigned", message: `You were added to "${team.name}"`, dedupeKey: `team:${team._id}:${userId}` } },
      { upsert: true }
    )));
    res.status(201).json({ success: true, data: populated });
  } catch (error) {
    next(error);
  }
};

const getTeam = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid team ID" });
    }
    const team = await serializeTeam(populateTeam(Team.findOne({ _id: req.params.id, ...teamAccessFilter(req.user) })));
    if (!team) return res.status(404).json({ success: false, message: "Team not found" });
    const projectIds = await Project.find({ team: team._id }).distinct("_id");
    const [projects, totalTasks, pendingTasks, completedTasks, activities, deadlines, taskIds] = await Promise.all([
      Project.find({ _id: { $in: projectIds } }).populate("manager", "name email").sort({ updatedAt: -1 }),
      Task.countDocuments({ project: { $in: projectIds } }),
      Task.countDocuments({ project: { $in: projectIds }, status: { $in: ["Pending", "Todo"] } }),
      Task.countDocuments({ project: { $in: projectIds }, status: "Completed" }),
      CollaborationActivity.find({ team: team._id })
        .populate("user", "name role")
        .populate("project", "name")
        .sort({ createdAt: -1 }).limit(12),
      Task.find({ project: { $in: projectIds }, status: { $ne: "Completed" }, dueDate: { $gte: new Date() } })
        .populate("project", "name").populate("assignee", "name")
        .sort({ dueDate: 1 }).limit(8),
      Task.find({ project: { $in: projectIds } }).distinct("_id")
    ]);
    const taskActivities = await TaskActivity.find({ task: { $in: taskIds } })
      .populate("user", "name role")
      .populate({ path: "task", select: "title project", populate: { path: "project", select: "name" } })
      .sort({ createdAt: -1 }).limit(12);
    const recentActivities = [
      ...activities.map(activity => ({
        ...activity.toObject(),
        project: activity.project || activity.task?.project || null
      })),
      ...taskActivities.map(activity => ({
        ...activity.toObject(),
        project: activity.task?.project || null
      }))
    ].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 12);
    const projectSummary = await Promise.all(projects.map(async project => {
      const [total, completed] = await Promise.all([
        Task.countDocuments({ project: project._id }),
        Task.countDocuments({ project: project._id, status: "Completed" })
      ]);
      return {
        ...project.toObject(),
        progress: { total, completed, percentage: total ? Math.round((completed / total) * 100) : 0 }
      };
    }));
    res.status(200).json({
      success: true,
      data: {
        team,
        projects: projectSummary,
        stats: {
          totalProjects: projects.length,
          activeProjects: projects.filter(project => ["Active", "In Progress"].includes(project.status)).length,
          completedProjects: projects.filter(project => project.status === "Completed").length,
          totalMembers: team.members.length,
          totalTasks,
          pendingTasks,
          completedTasks,
          progress: totalTasks ? Math.round((completedTasks / totalTasks) * 100) : 0
        },
        activities: recentActivities,
        deadlines
      }
    });
  } catch (error) {
    next(error);
  }
};

const updateTeam = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid team ID" });
    }
    const team = await Team.findOne({ _id: req.params.id, owner: req.user.id });
    if (!team) return res.status(404).json({ success: false, message: "Team not found" });
    const { name, description, logo, status } = req.body || {};
    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim()) return res.status(400).json({ success: false, message: "Team name is required" });
      team.name = name.trim();
    }
    if (description !== undefined) {
      if (typeof description !== "string" || description.length > 1000) return res.status(400).json({ success: false, message: "Description must be at most 1000 characters" });
      team.description = description.trim();
    }
    if (logo !== undefined) {
      if (logo && (typeof logo !== "string" || !/^https?:\/\//i.test(logo) || logo.length > 500)) return res.status(400).json({ success: false, message: "Team logo must be a valid HTTP(S) URL" });
      team.logo = logo.trim();
    }
    if (status !== undefined) {
      if (!["Active", "Archived"].includes(status)) return res.status(400).json({ success: false, message: "Select a valid team status" });
      team.status = status;
    }
    await team.save();
    res.status(200).json({ success: true, data: await serializeTeam(populateTeam(Team.findById(team._id))) });
  } catch (error) {
    next(error);
  }
};

const addTeamMember = async (req, res, next) => {
  try {
    const { userId, role = "Member" } = req.body || {};
    const team = await Team.findOne({ _id: req.params.id, owner: req.user.id });
    if (!team) return res.status(404).json({ success: false, message: "Team not found" });
    if (!mongoose.isValidObjectId(userId)) return res.status(400).json({ success: false, message: "Valid member ID is required" });
    if (team.members.some(member => String(member.user) === String(userId))) {
      return res.status(409).json({ success: false, message: "Member is already on this team" });
    }
    const validIds = await validateWorkspaceMembers([userId], req.user.id);
    if (!validIds) return res.status(400).json({ success: false, message: "Select an active member from your workspace" });
    if (typeof role !== "string" || !role.trim() || role.length > 60) return res.status(400).json({ success: false, message: "Member role must contain 1 to 60 characters" });
    team.members.push({ user: userId, role: role.trim() });
    await team.save();
    await ensureWorkspaceRoster(validIds, req.user.id);
    await Notification.updateOne(
      { dedupeKey: `team:${team._id}:${userId}` },
      { $setOnInsert: { user: userId, type: "team-assigned", message: `You were added to "${team.name}"`, dedupeKey: `team:${team._id}:${userId}` } },
      { upsert: true }
    );
    res.status(200).json({ success: true, data: await serializeTeam(populateTeam(Team.findById(team._id))) });
  } catch (error) {
    next(error);
  }
};

const removeTeamMember = async (req, res, next) => {
  try {
    const team = await Team.findOne({ _id: req.params.id, owner: req.user.id });
    if (!team) return res.status(404).json({ success: false, message: "Team not found" });
    if (String(team.leader) === String(req.params.userId)) return res.status(400).json({ success: false, message: "Change the team leader before removing them" });
    const before = team.members.length;
    team.members = team.members.filter(member => String(member.user) !== String(req.params.userId));
    if (team.members.length === before) return res.status(404).json({ success: false, message: "Team member not found" });
    const projects = await Project.find({ team: team._id }).select("_id");
    const projectIds = projects.map(project => project._id);
    if (await Project.exists({ _id: { $in: projectIds }, manager: req.params.userId })) {
      return res.status(409).json({ success: false, message: "Assign this member's managed projects to another manager before removing them" });
    }
    const assignedTasks = await Task.exists({ project: { $in: projectIds }, assignee: req.params.userId });
    if (assignedTasks) return res.status(409).json({ success: false, message: "Reassign this member's project tasks before removing them" });
    await team.save();
    await Project.updateMany({ team: team._id }, { $pull: { teamMembers: req.params.userId } });
    res.status(200).json({ success: true, data: await serializeTeam(populateTeam(Team.findById(team._id))) });
  } catch (error) {
    next(error);
  }
};

const updateTeamLeader = async (req, res, next) => {
  try {
    const { userId } = req.body || {};
    const team = await Team.findOne({ _id: req.params.id, owner: req.user.id });
    if (!team) return res.status(404).json({ success: false, message: "Team not found" });
    if (!team.members.some(member => String(member.user) === String(userId))) {
      return res.status(400).json({ success: false, message: "Team leader must be a current team member" });
    }
    team.leader = userId;
    team.members.forEach(member => { member.role = String(member.user) === String(userId) ? "Leader" : (member.role === "Leader" ? "Member" : member.role); });
    await team.save();
    res.status(200).json({ success: true, data: await serializeTeam(populateTeam(Team.findById(team._id))) });
  } catch (error) {
    next(error);
  }
};

const deleteTeam = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid team ID" });
    }
    const team = await Team.findOne({ _id: req.params.id, owner: req.user.id });
    if (!team) return res.status(404).json({ success: false, message: "Team not found" });
    const activities = await CollaborationActivity.find({ team: team._id }).select("_id");
    const notificationFilters = [{ dedupeKey: { $regex: `^team:${team._id}:` } }];
    if (activities.length) {
      notificationFilters.push({
        dedupeKey: { $regex: `^announcement:(?:${activities.map(activity => activity._id).join("|")}):` }
      });
    }
    await Promise.all([
      Project.updateMany({ team: team._id }, { $set: { team: null } }),
      CollaborationActivity.deleteMany({ team: team._id }),
      Notification.deleteMany({ $or: notificationFilters })
    ]);
    await team.deleteOne();
    res.status(200).json({ success: true, message: "Team deleted. Projects and tasks were preserved." });
  } catch (error) {
    next(error);
  }
};

const addAnnouncement = async (req, res, next) => {
  try {
    const team = await Team.findOne({ _id: req.params.id, ...teamAccessFilter(req.user) });
    if (!team) return res.status(404).json({ success: false, message: "Team not found" });
    const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
    if (!message || message.length > 1000) return res.status(400).json({ success: false, message: "Announcement must contain 1 to 1000 characters" });
    const activity = await CollaborationActivity.create({ team: team._id, user: req.user.id, type: "announcement", message });
    await Promise.all(team.members.filter(member => String(member.user) !== String(req.user.id)).map(member => Notification.create({
      user: member.user,
      type: "team-announcement",
      message: `New announcement in "${team.name}"`,
      dedupeKey: `announcement:${activity._id}:${member.user}`
    })));
    res.status(201).json({ success: true, data: await CollaborationActivity.findById(activity._id).populate("user", "name role") });
  } catch (error) {
    next(error);
  }
};

const getProjectDiscussion = async (req, res, next) => {
  try {
    const project = await Project.findById(req.params.projectId);
    if (!project || (!isAdmin(req) && !project.teamMembers.some(member => String(member) === String(req.user.id)) && String(project.manager) !== String(req.user.id))) {
      return res.status(404).json({ success: false, message: "Project not found" });
    }
    const comments = await CollaborationActivity.find({ project: project._id, type: "project-comment" })
      .populate("user", "name role").sort({ createdAt: 1 });
    res.status(200).json({ success: true, data: comments });
  } catch (error) {
    next(error);
  }
};

const addProjectComment = async (req, res, next) => {
  try {
    const project = await Project.findById(req.params.projectId);
    if (!project || (!isAdmin(req) && !project.teamMembers.some(member => String(member) === String(req.user.id)) && String(project.manager) !== String(req.user.id))) {
      return res.status(404).json({ success: false, message: "Project not found" });
    }
    if (!project.team) return res.status(400).json({ success: false, message: "Project is not assigned to a team" });
    const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
    if (!message || message.length > 1000) return res.status(400).json({ success: false, message: "Comment must contain 1 to 1000 characters" });
    const comment = await CollaborationActivity.create({
      team: project.team,
      project: project._id,
      user: req.user.id,
      type: "project-comment",
      message
    });
    res.status(201).json({ success: true, data: await CollaborationActivity.findById(comment._id).populate("user", "name role") });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getTeams, getAvailableUsers, createTeam, getTeam, updateTeam, deleteTeam, addTeamMember,
  removeTeamMember, updateTeamLeader, addAnnouncement,
  getProjectDiscussion, addProjectComment
};

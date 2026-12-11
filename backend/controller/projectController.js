const mongoose = require("mongoose");
const Project = require("../models/project");
const Task = require("../models/task");
const TeamMember = require("../models/teamMember");
const TaskActivity = require("../models/taskActivity");
const Notification = require("../models/notification");
const Team = require("../models/team");

const projectScope = user => user.role === "admin"
  ? {}
  : { $or: [{ createdBy: user.id }, { teamMembers: user.id }, { manager: user.id }] };

const resolveTeamIds = async (ids, ownerId) => {
  if (!Array.isArray(ids)) return null;
  const uniqueIds = [...new Set((ids || []).map(String))];
  if (uniqueIds.some(id => !mongoose.isValidObjectId(id))) return null;
  const members = await TeamMember.find({ user: { $in: uniqueIds }, teamOwner: ownerId })
    .populate({ path: "user", match: { isActive: true, role: "user" }, select: "_id" });
  const activeIds = members.filter(member => member.user).map(member => String(member.user._id));
  if (activeIds.length !== uniqueIds.length) return null;
  return activeIds;
};

const projectProgress = async project => {
  const [total, completed] = await Promise.all([
    Task.countDocuments({ project: project._id }),
    Task.countDocuments({ project: project._id, status: "Completed" })
  ]);
  return { total, completed, percentage: total ? Math.round((completed / total) * 100) : 0 };
};

const serializeProject = async project => ({
  ...project.toObject(),
  progress: await projectProgress(project)
});

const getProjects = async (req, res, next) => {
  try {
    const filter = req.user.role === "admin" && req.query.managed === "true"
      ? { createdBy: req.user.id }
      : projectScope(req.user);
    const projects = await Project.find(filter)
      .populate("manager", "name email")
      .populate("team", "name logo leader")
      .populate("teamMembers", "name email designation availability")
      .sort({ updatedAt: -1 });
    const data = await Promise.all(projects.map(serializeProject));
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

const getProject = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid project ID" });
    }
    const project = await Project.findOne({ ...projectScope(req.user), _id: req.params.id })
      .populate("manager", "name email")
      .populate("team", "name logo leader")
      .populate("teamMembers", "name email designation availability");
    if (!project) return res.status(404).json({ success: false, message: "Project not found" });
    res.status(200).json({ success: true, data: await serializeProject(project) });
  } catch (error) {
    next(error);
  }
};

const createProject = async (req, res, next) => {
  try {
    const {
      name,
      description = "",
      manager,
      projectManager,
      team: teamId,
      teamMembers = [],
      startDate,
      endDate,
      dueDate,
      priority = "Medium",
      status = "Planning"
    } = req.body || {};
    const projectEndDate = endDate || dueDate;
    if (typeof name !== "string" || !name.trim() || !startDate || !projectEndDate) {
      return res.status(400).json({ success: false, message: "Project name and dates are required" });
    }
    if (new Date(startDate) > new Date(projectEndDate)) {
      return res.status(400).json({ success: false, message: "End date must be on or after the start date" });
    }
    const isAdmin = req.user.role === "admin";
    let team;
    if (isAdmin) {
      let selectedMembers = teamMembers;
      let selectedTeam = null;
      if (teamId !== undefined) {
        if (!mongoose.isValidObjectId(teamId)) return res.status(400).json({ success: false, message: "Invalid team" });
        selectedTeam = await Team.findOne({ _id: teamId, owner: req.user.id });
        if (!selectedTeam) return res.status(400).json({ success: false, message: "Select a team you manage" });
        if (!Array.isArray(teamMembers) || !teamMembers.length) {
          selectedMembers = selectedTeam.members.map(member => String(member.user));
        } else if (teamMembers.some(id => !selectedTeam.members.some(member => String(member.user) === String(id)))) {
          return res.status(400).json({ success: false, message: "Project members must belong to the selected team" });
        }
      }
      team = await resolveTeamIds(selectedMembers, req.user.id);
      if (!team) return res.status(400).json({ success: false, message: "Select team members from your team" });
    } else {
      if (!Array.isArray(teamMembers)) {
        return res.status(400).json({ success: false, message: "Team members must be a list" });
      }
      const uniqueIds = [...new Set(teamMembers.map(String))];
      if (uniqueIds.some(id => id !== String(req.user.id))) {
        return res.status(403).json({ success: false, message: "Only Admins can allocate other team members" });
      }
      team = uniqueIds;
    }
    const requestedManager = manager || projectManager;
    if (!isAdmin && requestedManager && String(requestedManager) !== String(req.user.id)) {
      return res.status(403).json({ success: false, message: "You can only manage your own project" });
    }
    const managerId = isAdmin
      ? requestedManager || (teamId ? String((await Team.findById(teamId)).leader) : (team[0] ? String(team[0]) : String(req.user.id)))
      : String(req.user.id);
    if (!mongoose.isValidObjectId(managerId)) {
      return res.status(400).json({ success: false, message: "Invalid project manager" });
    }
    if (isAdmin && String(managerId) !== String(req.user.id) && !team.some(id => String(id) === String(managerId))) {
      return res.status(400).json({ success: false, message: "Project manager must be a member of your team" });
    }
    const project = await Project.create({
      name,
      description,
      manager: managerId,
      team: teamId || null,
      teamMembers: team,
      startDate,
      endDate: projectEndDate,
      priority,
      status,
      createdBy: req.user.id
    });
    await Promise.all(team.map(userId => Notification.updateOne(
      { dedupeKey: `project:${project._id}:${userId}` },
      {
        $setOnInsert: {
          user: userId,
          project: project._id,
          type: "project-assigned",
          message: `You were added to "${project.name}"`,
          dedupeKey: `project:${project._id}:${userId}`
        }
      },
      { upsert: true }
    )));
    res.status(201).json({ success: true, message: "Project created successfully", data: await serializeProject(project) });
  } catch (error) {
    next(error);
  }
};

const updateProject = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid project ID" });
    }
    const isAdmin = req.user.role === "admin";
    const projectFilter = { _id: req.params.id };
    if (!isAdmin) projectFilter.createdBy = req.user.id;
    const project = await Project.findOne(projectFilter);
    if (!project) return res.status(404).json({ success: false, message: "Project not found" });

    const {
      name,
      description,
      manager,
      projectManager,
      team: teamId,
      teamMembers,
      startDate,
      endDate,
      dueDate,
      priority,
      status
    } = req.body || {};
    const originalTeam = project.teamMembers.map(id => String(id));
    let updatedTeam = project.teamMembers;
    let updatedTeamId = project.team;
    let selectedTeam = project.team
      ? await Team.findOne({ _id: project.team, owner: project.createdBy })
      : null;
    if (teamId !== undefined) {
      if (teamId && !mongoose.isValidObjectId(teamId)) {
        return res.status(400).json({ success: false, message: "Invalid team" });
      }
      selectedTeam = teamId ? await Team.findOne({ _id: teamId, owner: project.createdBy }) : null;
      if (teamId && !selectedTeam) {
        return res.status(400).json({ success: false, message: "Select a team you manage" });
      }
      updatedTeamId = selectedTeam?._id || null;
      if (teamMembers === undefined && selectedTeam) {
        updatedTeam = selectedTeam.members.map(member => member.user);
      } else if (teamMembers === undefined && !selectedTeam) {
        updatedTeam = [];
      }
    }
    if (teamMembers !== undefined) {
      if (isAdmin) {
        updatedTeam = await resolveTeamIds(teamMembers, project.createdBy);
        if (!updatedTeam) return res.status(400).json({ success: false, message: "Select team members from this project team" });
        if (selectedTeam && updatedTeam.some(id => !selectedTeam.members.some(member => String(member.user) === String(id)))) {
          return res.status(400).json({ success: false, message: "Project members must belong to the selected team" });
        }
      } else {
        if (!Array.isArray(teamMembers)) {
          return res.status(400).json({ success: false, message: "Team members must be a list" });
        }
        updatedTeam = [...new Set(teamMembers.map(String))];
        if (updatedTeam.some(id => id !== String(req.user.id))) {
          return res.status(403).json({ success: false, message: "Only Admins can allocate other team members" });
        }
      }
    }
    const removedMembers = project.teamMembers.filter(id => !updatedTeam.some(memberId => String(memberId) === String(id)));
    if (removedMembers.length && await Task.exists({ project: project._id, assignee: { $in: removedMembers } })) {
      return res.status(400).json({ success: false, message: "Reassign this project's tasks before removing their assignees" });
    }
    const requestedManager = manager === undefined ? projectManager : manager;
    const updatedManager = requestedManager === undefined
      ? project.manager
      : isAdmin ? requestedManager : String(req.user.id);
    if (!isAdmin && requestedManager !== undefined && String(requestedManager) !== String(req.user.id)) {
      return res.status(403).json({ success: false, message: "You can only manage your own project" });
    }
    if (!mongoose.isValidObjectId(updatedManager)) {
      return res.status(400).json({ success: false, message: "Invalid project manager" });
    }
    if (String(updatedManager) !== String(project.createdBy) && !updatedTeam.some(id => String(id) === String(updatedManager))) {
      return res.status(400).json({ success: false, message: "Project manager must be a member of the project team" });
    }
    const nextStartDate = startDate === undefined ? project.startDate : new Date(startDate);
    const requestedEndDate = endDate === undefined ? dueDate : endDate;
    const nextEndDate = requestedEndDate === undefined ? project.endDate : new Date(requestedEndDate);
    if (nextStartDate > nextEndDate) {
      return res.status(400).json({ success: false, message: "End date must be on or after the start date" });
    }
    if (status === "Completed") {
      const unfinished = await Task.countDocuments({ project: project._id, status: { $ne: "Completed" } });
      if (unfinished > 0) {
        return res.status(400).json({ success: false, message: "Complete all project tasks before completing the project" });
      }
    }

    if (name !== undefined) project.name = name;
    if (description !== undefined) project.description = description;
    project.manager = updatedManager;
    project.team = updatedTeamId;
    project.teamMembers = updatedTeam;
    project.startDate = nextStartDate;
    project.endDate = nextEndDate;
    if (priority !== undefined) project.priority = priority;
    if (status !== undefined) project.status = status;
    await project.save();
    const addedMembers = updatedTeam.filter(id => !originalTeam.includes(String(id)));
    await Promise.all(addedMembers.map(userId => Notification.updateOne(
      { dedupeKey: `project:${project._id}:${userId}` },
      {
        $setOnInsert: {
          user: userId,
          project: project._id,
          type: "project-assigned",
          message: `You were added to "${project.name}"`,
          dedupeKey: `project:${project._id}:${userId}`
        }
      },
      { upsert: true }
    )));
    await Promise.all(updatedTeam.map(userId => {
      const dedupeKey = `project-updated:${project._id}:${Date.now()}:${userId}`;
      return Notification.updateOne(
        { dedupeKey },
        {
          $setOnInsert: {
            user: userId,
            project: project._id,
            type: "project-updated",
            message: `"${project.name}" was updated`,
            dedupeKey
          }
        },
        { upsert: true }
      );
    }));
    const populated = await Project.findById(project._id)
      .populate("manager", "name email")
      .populate("team", "name logo leader")
      .populate("teamMembers", "name email designation availability");
    res.status(200).json({ success: true, message: "Project updated successfully", data: await serializeProject(populated) });
  } catch (error) {
    next(error);
  }
};

const deleteProject = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid project ID" });
    }
    const projectFilter = { _id: req.params.id };
    if (req.user.role !== "admin") projectFilter.createdBy = req.user.id;
    const project = await Project.findOne(projectFilter);
    if (!project) return res.status(404).json({ success: false, message: "Project not found" });
    const tasks = await Task.find({ project: project._id }).select("_id");
    const taskIds = tasks.map(task => task._id);
    await Promise.all([
      TaskActivity.deleteMany({ task: { $in: taskIds } }),
      Notification.deleteMany({ project: project._id }),
      Notification.deleteMany({ task: { $in: taskIds } }),
      Task.deleteMany({ project: project._id })
    ]);
    await project.deleteOne();
    res.status(200).json({ success: true, message: "Project and its tasks were deleted" });
  } catch (error) {
    next(error);
  }
};

module.exports = { getProjects, getProject, createProject, updateProject, deleteProject };

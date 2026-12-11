const mongoose = require("mongoose");
const Task = require("../models/task");
const Project = require("../models/project");
const TeamMember = require("../models/teamMember");
const User = require("../models/user");
const TaskActivity = require("../models/taskActivity");
const Notification = require("../models/notification");

const todayStart = () => {
  const date = new Date();
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
};
const taskScope = async user => user.role === "admin"
  ? { project: { $exists: true } }
  : {
      $and: [
        {
          $or: [
            { assignee: user.id },
            { createdBy: user.id },
            { project: { $in: await Project.find({ manager: user.id }).distinct("_id") } }
          ]
        }
      ]
    };
const canManageTask = async (user, task) => {
  if (user.role === "admin" || String(task.createdBy) === String(user.id)) return true;
  return Boolean(await Project.exists({ _id: task.project, manager: user.id }));
};
const effectiveStatus = (task, cutoff = todayStart()) => {
  if (task.status !== "Completed" && task.dueDate && new Date(task.dueDate) < cutoff) return "Overdue";
  return task.status;
};
const serializeTask = task => {
  const data = task.toObject ? task.toObject() : task;
  return { ...data, baseStatus: data.status, status: effectiveStatus(data) };
};
const populateTask = query => query
  .populate("project", "projectId name status")
  .populate("assignee", "name email designation")
  .populate("createdBy", "name email");

const addNotification = (user, task, type, message, dedupeKey) => Notification.updateOne(
  { dedupeKey },
  { $setOnInsert: { user, task, type, message, dedupeKey } },
  { upsert: true }
);

const getTasks = async (req, res, next) => {
  try {
    const filter = await taskScope(req.user);
    const { search, project, priority, status, sort = "asc" } = req.query;
    if (project && project !== "All" && !mongoose.isValidObjectId(project)) {
      return res.status(400).json({ success: false, message: "Invalid project filter" });
    }
    if (priority && !["All", "Low", "Medium", "High"].includes(priority)) {
      return res.status(400).json({ success: false, message: "Invalid priority filter" });
    }
    if (status && !["All", "Todo", "Pending", "In Progress", "Review", "Completed", "Overdue"].includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid task status filter" });
    }
    if (!["asc", "desc"].includes(sort)) {
      return res.status(400).json({ success: false, message: "Invalid due-date sort order" });
    }
    if (search !== undefined && (typeof search !== "string" || search.length > 100)) {
      return res.status(400).json({ success: false, message: "Search must be a string of at most 100 characters" });
    }
    if (project && project !== "All") filter.project = project;
    if (priority && priority !== "All") filter.priority = priority;
    const cutoff = todayStart();
    if (status === "Overdue") {
      filter.status = { $ne: "Completed" };
      filter.dueDate = { $lt: cutoff };
    } else if (status && status !== "All") {
      filter.status = status;
      if (status !== "Completed") filter.dueDate = { $gte: cutoff };
    }
    if (search && search.trim()) {
      const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      const [projects, team] = await Promise.all([
        Project.find({ name: regex }).select("_id"),
        req.user.role === "admin"
          ? Promise.resolve([])
          : TeamMember.find({ teamOwner: req.user.id }).populate({ path: "user", match: { name: regex }, select: "_id" })
      ]);
      const projectIds = projects.map(item => item._id);
      const assigneeIds = team.filter(item => item.user).map(item => item.user._id);
      filter.$or = [
        { title: regex },
        { description: regex },
        { project: { $in: projectIds } },
        { assignee: { $in: assigneeIds } }
      ];
    }
    const tasks = await populateTask(Task.find(filter).sort({ dueDate: sort === "asc" ? 1 : -1, createdAt: -1 }));
    res.status(200).json({ success: true, data: tasks.map(serializeTask) });
  } catch (error) {
    next(error);
  }
};

const getTask = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid task ID" });
    }
    const task = await populateTask(Task.findOne({ ...await taskScope(req.user), _id: req.params.id }));
    if (!task) return res.status(404).json({ success: false, message: "Task not found" });
    res.status(200).json({ success: true, data: serializeTask(task) });
  } catch (error) {
    next(error);
  }
};

const getTaskStats = async (req, res, next) => {
  try {
    const filter = await taskScope(req.user);
    const cutoff = todayStart();
    const [total, pending, inProgress, review, completed, overdue] = await Promise.all([
      Task.countDocuments(filter),
      Task.countDocuments({ ...filter, status: { $in: ["Pending", "Todo"] }, dueDate: { $gte: cutoff } }),
      Task.countDocuments({ ...filter, status: "In Progress", dueDate: { $gte: cutoff } }),
      Task.countDocuments({ ...filter, status: "Review", dueDate: { $gte: cutoff } }),
      Task.countDocuments({ ...filter, status: "Completed" }),
      Task.countDocuments({ ...filter, status: { $ne: "Completed" }, dueDate: { $lt: cutoff } })
    ]);
    res.status(200).json({
      success: true,
      data: { total, pending, inProgress, review, completed, overdue, completionPercentage: total ? Math.round((completed / total) * 100) : 0 }
    });
  } catch (error) {
    next(error);
  }
};

const validateAssignee = async (assigneeId, project) => {
  if (!mongoose.isValidObjectId(assigneeId)) return null;
  if (!project.teamMembers.some(id => String(id) === String(assigneeId))) return null;
  const user = await User.findOne({ _id: assigneeId, isActive: true, role: "user" });
  if (!user) return null;
  if (!project.team && String(project.createdBy) !== String(assigneeId)) {
    const rosterMember = await TeamMember.exists({ user: assigneeId, teamOwner: project.createdBy });
    if (!rosterMember) return null;
  }
  return user;
};

const createTask = async (req, res, next) => {
  try {
    const { title, project: projectId, description = "", assignee: assigneeId, startDate, dueDate, priority = "Medium", status = "Todo" } = req.body || {};
    if (typeof title !== "string" || !title.trim() || !projectId || !dueDate || !assigneeId) {
      return res.status(400).json({ success: false, message: "Task name, project, assignee, and due date are required" });
    }
    if (!mongoose.isValidObjectId(projectId)) {
      return res.status(400).json({ success: false, message: "Invalid project" });
    }
    const projectFilter = { _id: projectId };
    if (req.user.role !== "admin") projectFilter.$or = [{ createdBy: req.user.id }, { manager: req.user.id }];
    const project = await Project.findOne(projectFilter);
    if (!project) return res.status(400).json({ success: false, message: "Select a project you manage" });
    const assignee = await validateAssignee(assigneeId, project);
    if (!assignee) return res.status(400).json({ success: false, message: "Assignee must be an active member of this project" });
    if (startDate && new Date(startDate) > new Date(dueDate)) {
      return res.status(400).json({ success: false, message: "Due date must be on or after the start date" });
    }
    const task = await Task.create({
      title,
      project: project._id,
      description,
      assignee: assignee._id,
      createdBy: req.user.id,
      startDate,
      dueDate,
      priority,
      status
    });
    await Promise.all([
      TaskActivity.create({ task: task._id, user: req.user.id, type: "assignment", message: `Task assigned to ${assignee.name}` }),
      addNotification(assignee._id, task._id, "task-assigned", `You were assigned "${task.title}"`, `assigned:${task._id}:${assignee._id}`)
    ]);
    const populated = await populateTask(Task.findById(task._id));
    res.status(201).json({ success: true, message: "Task created successfully", data: serializeTask(populated) });
  } catch (error) {
    next(error);
  }
};

const updateTask = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid task ID" });
    }
    const task = await Task.findOne({ ...await taskScope(req.user), _id: req.params.id });
    if (!task) return res.status(404).json({ success: false, message: "Task not found" });
    const canManage = await canManageTask(req.user, task);
    if (!canManage && String(task.assignee) !== String(req.user.id)) {
      return res.status(404).json({ success: false, message: "Task not found" });
    }
    const body = req.body || {};
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return res.status(400).json({ success: false, message: "A task object is required" });
    }
    const allowedFields = canManage
      ? ["title", "project", "description", "assignee", "startDate", "dueDate", "priority", "status"]
      : ["status"];
    if (Object.keys(body).some(field => !allowedFields.includes(field))) {
      return res.status(403).json({ success: false, message: "You cannot edit these task fields" });
    }
    const oldStatus = task.status;
    const oldAssignee = String(task.assignee);
    const projectFilter = { _id: body.project };
    if (req.user.role !== "admin") projectFilter.$or = [{ createdBy: req.user.id }, { manager: req.user.id }];
    const nextProject = body.project === undefined
      ? await Project.findById(task.project)
      : await Project.findOne(projectFilter);
    if (!nextProject) return res.status(400).json({ success: false, message: "Select a project you manage" });
    if (body.project !== undefined) task.project = nextProject._id;
    if (body.assignee !== undefined) {
      const assignee = await validateAssignee(body.assignee, nextProject);
      if (!assignee) return res.status(400).json({ success: false, message: "Assignee must be an active member of this project" });
      task.assignee = assignee._id;
    } else if (body.project !== undefined && !nextProject.teamMembers.some(id => String(id) === oldAssignee)) {
      return res.status(400).json({ success: false, message: "Assign the task to a member of the selected project" });
    }
    for (const field of ["title", "description", "startDate", "dueDate", "priority", "status"]) {
      if (body[field] !== undefined) task[field] = body[field];
    }
    if (task.startDate && task.startDate > task.dueDate) {
      return res.status(400).json({ success: false, message: "Due date must be on or after the start date" });
    }
    await task.save();
    const actions = [];
    if (oldStatus !== task.status) {
      actions.push(TaskActivity.create({ task: task._id, user: req.user.id, type: "status", message: `Status changed from ${oldStatus} to ${task.status}` }));
      if (String(task.createdBy) !== String(req.user.id)) {
        actions.push(addNotification(task.createdBy, task._id, "status-changed", `${task.title} is now ${task.status}`, `status:${task._id}:${task.status}:${Date.now()}`));
      }
    }
    if (oldAssignee !== String(task.assignee)) {
      const assignee = await validateAssignee(task.assignee, nextProject);
      actions.push(TaskActivity.create({ task: task._id, user: req.user.id, type: "assignment", message: `Task assigned to ${assignee.name}` }));
      actions.push(addNotification(assignee._id, task._id, "task-assigned", `You were assigned "${task.title}"`, `assigned:${task._id}:${assignee._id}`));
    }
    await Promise.all(actions);
    const populated = await populateTask(Task.findById(task._id));
    res.status(200).json({ success: true, message: "Task updated successfully", data: serializeTask(populated) });
  } catch (error) {
    next(error);
  }
};

const deleteTask = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid task ID" });
    }
    const task = await Task.findOneAndDelete({ ...await taskScope(req.user), _id: req.params.id });
    if (!task) return res.status(404).json({ success: false, message: "Task not found" });
    await Promise.all([
      TaskActivity.deleteMany({ task: task._id }),
      Notification.deleteMany({ task: task._id })
    ]);
    res.status(200).json({ success: true, message: "Task deleted successfully" });
  } catch (error) {
    next(error);
  }
};

const getTaskComments = async (req, res, next) => {
  try {
    const task = await Task.findOne({ ...await taskScope(req.user), _id: req.params.id });
    if (!task || (!(await canManageTask(req.user, task)) && String(task.assignee) !== String(req.user.id))) {
      return res.status(404).json({ success: false, message: "Task not found" });
    }
    const comments = await TaskActivity.find({ task: task._id, type: "comment" })
      .populate("user", "name role")
      .sort({ createdAt: 1 });
    res.status(200).json({ success: true, data: comments });
  } catch (error) {
    next(error);
  }
};

const getTaskActivity = async (req, res, next) => {
  try {
    const task = await Task.findOne({ ...await taskScope(req.user), _id: req.params.id });
    if (!task || (!(await canManageTask(req.user, task)) && String(task.assignee) !== String(req.user.id))) {
      return res.status(404).json({ success: false, message: "Task not found" });
    }
    const activity = await TaskActivity.find({ task: task._id })
      .populate("user", "name role")
      .sort({ createdAt: 1 });
    res.status(200).json({ success: true, data: activity });
  } catch (error) {
    next(error);
  }
};

const addTaskComment = async (req, res, next) => {
  try {
    const task = await Task.findOne({ ...await taskScope(req.user), _id: req.params.id });
    if (!task || (!(await canManageTask(req.user, task)) && String(task.assignee) !== String(req.user.id))) {
      return res.status(404).json({ success: false, message: "Task not found" });
    }
    const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
    if (!message || message.length > 1000) {
      return res.status(400).json({ success: false, message: "Comment must contain 1 to 1000 characters" });
    }
    const comment = await TaskActivity.create({ task: task._id, user: req.user.id, type: "comment", message });
    const notifyUser = String(task.createdBy) === String(req.user.id) ? task.assignee : task.createdBy;
    if (String(notifyUser) !== String(req.user.id)) {
      await addNotification(notifyUser, task._id, "task-updated", `New update on "${task.title}"`, `comment:${comment._id}`);
    }
    const populated = await TaskActivity.findById(comment._id).populate("user", "name role");
    res.status(201).json({ success: true, data: populated });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getTasks,
  getTask,
  getTaskStats,
  createTask,
  updateTask,
  deleteTask,
  getTaskComments,
  getTaskActivity,
  addTaskComment
};

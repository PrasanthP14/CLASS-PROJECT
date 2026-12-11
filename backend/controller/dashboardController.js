const Project = require("../models/project");
const Task = require("../models/task");
const User = require("../models/user");
const TeamMember = require("../models/teamMember");
const TaskActivity = require("../models/taskActivity");
const Notification = require("../models/notification");

const todayStart = () => {
  const date = new Date();
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
};

const getDashboardSummary = async (req, res, next) => {
  try {
    const isAdmin = req.user.role === "admin";
    const projectFilter = isAdmin
      ? {}
      : { $or: [{ createdBy: req.user.id }, { teamMembers: req.user.id }, { manager: req.user.id }] };
    const taskFilter = isAdmin ? { project: { $exists: true } } : { assignee: req.user.id };
    const cutoff = todayStart();
    const upcomingLimit = new Date(cutoff);
    upcomingLimit.setUTCDate(upcomingLimit.getUTCDate() + 8);

    const [
      totalProjects,
      activeProjects,
      completedProjects,
      totalTasks,
      pendingTasks,
      inProgressTasks,
      reviewTasks,
      completedTasks,
      overdueTasks,
      teamMembers,
      upcomingDeadlines,
      recentTasks,
      projectList,
      user
    ] = await Promise.all([
      Project.countDocuments(projectFilter),
      Project.countDocuments({ ...projectFilter, status: { $in: ["Active", "In Progress"] } }),
      Project.countDocuments({ ...projectFilter, status: "Completed" }),
      Task.countDocuments(taskFilter),
      Task.countDocuments({ ...taskFilter, status: { $in: ["Pending", "Todo"] }, dueDate: { $gte: cutoff } }),
      Task.countDocuments({ ...taskFilter, status: "In Progress", dueDate: { $gte: cutoff } }),
      Task.countDocuments({ ...taskFilter, status: "Review", dueDate: { $gte: cutoff } }),
      Task.countDocuments({ ...taskFilter, status: "Completed" }),
      Task.countDocuments({ ...taskFilter, status: { $ne: "Completed" }, dueDate: { $lt: cutoff } }),
      isAdmin ? TeamMember.countDocuments({ teamOwner: req.user.id }) : Promise.resolve(0),
      Task.find({ ...taskFilter, status: { $ne: "Completed" }, dueDate: { $gte: cutoff, $lt: upcomingLimit } })
        .populate("project", "name projectId")
        .populate("assignee", "name")
        .sort({ dueDate: 1 })
        .limit(10),
      Task.find(taskFilter)
        .populate("project", "name projectId")
        .populate("assignee", "name")
        .sort({ updatedAt: -1 })
        .limit(8),
      Project.find(projectFilter).sort({ createdAt: -1 }).limit(8).select("name projectId status endDate teamMembers"),
      User.findById(req.user.id).select("name role")
    ]);

    const workload = isAdmin
      ? await TeamMember.find({ teamOwner: req.user.id }).populate("user", "name designation")
      : [];
    const taskCounts = workload.length
      ? await Task.aggregate([
          { $match: { assignee: { $in: workload.map(member => member.user?._id).filter(Boolean) } } },
          { $group: { _id: "$assignee", total: { $sum: 1 }, completed: { $sum: { $cond: [{ $eq: ["$status", "Completed"] }, 1, 0] } } } }
        ])
      : [];
    const countsByUser = new Map(taskCounts.map(row => [String(row._id), row]));
    const projectProgress = await Promise.all(projectList.map(async project => {
      const [total, completed] = await Promise.all([
        Task.countDocuments({ project: project._id }),
        Task.countDocuments({ project: project._id, status: "Completed" })
      ]);
      return {
        _id: project._id,
        name: project.name,
        projectId: project.projectId,
        status: project.status,
        endDate: project.endDate,
        progress: total ? Math.round((completed / total) * 100) : 0
      };
    }));
    const taskIds = await Task.find(taskFilter).distinct("_id");
    const recentActivities = await TaskActivity.find({ task: { $in: taskIds } })
      .populate("user", "name role")
      .populate({ path: "task", select: "title project", populate: { path: "project", select: "name" } })
      .sort({ createdAt: -1 })
      .limit(8);
    const recentNotifications = await Notification.find({ user: req.user.id })
      .sort({ createdAt: -1 })
      .limit(5);

    res.status(200).json({
      success: true,
      data: {
        user,
        stats: {
          totalProjects,
          activeProjects,
          completedProjects,
          totalTeamMembers: teamMembers,
          totalTasks,
          pendingTasks,
          inProgressTasks,
          reviewTasks,
          completedTasks,
          overdueTasks,
          completionPercentage: totalTasks ? Math.round((completedTasks / totalTasks) * 100) : 0
        },
        upcomingDeadlines,
        recentTasks,
        projects: projectProgress,
        recentActivities,
        recentNotifications,
        teamWorkload: workload.map(member => {
          const stats = countsByUser.get(String(member.user?._id));
          return {
            user: member.user,
            designation: member.user?.designation,
            taskCount: stats?.total || 0,
            completedCount: stats?.completed || 0
          };
        })
      }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { getDashboardSummary };

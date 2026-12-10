const Task = require("../models/task");
const Notification = require("../models/notification");

const todayStart = () => {
  const date = new Date();
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
};

const getNotifications = async (req, res, next) => {
  try {
    const cutoff = todayStart();
    const soon = new Date(cutoff);
    soon.setUTCDate(soon.getUTCDate() + 4);
    const tasks = await Task.find({
      assignee: req.user.id,
      status: { $ne: "Completed" },
      dueDate: { $lt: soon }
    }).select("_id title dueDate");
    for (const task of tasks) {
      const overdue = task.dueDate < cutoff;
      const dateKey = task.dueDate.toISOString().slice(0, 10);
      const type = overdue ? "task-overdue" : "deadline-approaching";
      await Notification.updateOne(
        { dedupeKey: `${type}:${task._id}:${dateKey}` },
        {
          $setOnInsert: {
            user: req.user.id,
            task: task._id,
            type,
            message: overdue
              ? `"${task.title}" is overdue`
              : `"${task.title}" is due on ${dateKey}`,
            dedupeKey: `${type}:${task._id}:${dateKey}`
          }
        },
        { upsert: true }
      );
    }
    const [notifications, unreadCount] = await Promise.all([
      Notification.find({ user: req.user.id })
        .populate("task", "title taskId")
        .populate("project", "name projectId")
        .sort({ createdAt: -1 })
        .limit(50),
      Notification.countDocuments({ user: req.user.id, readAt: null })
    ]);
    res.status(200).json({ success: true, data: notifications, unreadCount });
  } catch (error) {
    next(error);
  }
};

const markNotificationRead = async (req, res, next) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, user: req.user.id },
      { $set: { readAt: new Date() } },
      { new: true }
    );
    if (!notification) return res.status(404).json({ success: false, message: "Notification not found" });
    res.status(200).json({ success: true, data: notification });
  } catch (error) {
    next(error);
  }
};

const markAllNotificationsRead = async (req, res, next) => {
  try {
    await Notification.updateMany(
      { user: req.user.id, readAt: null },
      { $set: { readAt: new Date() } }
    );
    res.status(200).json({ success: true, message: "All notifications marked as read" });
  } catch (error) {
    next(error);
  }
};

module.exports = { getNotifications, markNotificationRead, markAllNotificationsRead };

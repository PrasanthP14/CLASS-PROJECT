const express = require("express");
const router = express.Router();
const authmiddleware = require("../middleware/authmiddleware");
const authorizedrole = require("../middleware/rolemiddleware");
const {
  getTasks,
  getTask,
  getTaskStats,
  createTask,
  updateTask,
  deleteTask,
  getTaskComments,
  getTaskActivity,
  addTaskComment
} = require("../controller/taskController");

router.use(authmiddleware);
router.get("/stats", getTaskStats);
router.get("/", getTasks);
router.post("/", authorizedrole("admin"), createTask);
router.get("/:id/comments", getTaskComments);
router.post("/:id/comments", addTaskComment);
router.get("/:id/activity", getTaskActivity);
router.get("/:id", getTask);
router.patch("/:id", updateTask);
router.delete("/:id", authorizedrole("admin"), deleteTask);

module.exports = router;

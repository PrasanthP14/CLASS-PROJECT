const express = require("express");
const authmiddleware = require("../middleware/authmiddleware");
const {
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead
} = require("../controller/notificationController");

const router = express.Router();
router.use(authmiddleware);
router.get("/", getNotifications);
router.patch("/read-all", markAllNotificationsRead);
router.patch("/:id/read", markNotificationRead);

module.exports = router;

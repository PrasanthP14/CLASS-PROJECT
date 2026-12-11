const express = require("express");
const authmiddleware = require("../middleware/authmiddleware");
const authorizedrole = require("../middleware/rolemiddleware");
const {
  getTeams,
  getAvailableUsers,
  createTeam,
  getTeam,
  updateTeam,
  deleteTeam,
  addTeamMember,
  removeTeamMember,
  updateTeamLeader,
  addAnnouncement,
  getProjectDiscussion,
  addProjectComment
} = require("../controller/teamWorkspaceController");

const router = express.Router();
router.use(authmiddleware);
router.get("/", getTeams);
router.get("/available-users", authorizedrole("admin"), getAvailableUsers);
router.post("/", authorizedrole("admin"), createTeam);
router.get("/:id", getTeam);
router.patch("/:id", authorizedrole("admin"), updateTeam);
router.delete("/:id", authorizedrole("admin"), deleteTeam);
router.post("/:id/members", authorizedrole("admin"), addTeamMember);
router.delete("/:id/members/:userId", authorizedrole("admin"), removeTeamMember);
router.patch("/:id/leader", authorizedrole("admin"), updateTeamLeader);
router.post("/:id/announcements", addAnnouncement);
router.get("/projects/:projectId/discussion", getProjectDiscussion);
router.post("/projects/:projectId/discussion", addProjectComment);

module.exports = router;

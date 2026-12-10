const express = require("express");
const authmiddleware = require("../middleware/authmiddleware");
const authorizedrole = require("../middleware/rolemiddleware");
const {
  getTeamMembers,
  createTeamMember,
  updateTeamMember,
  deleteTeamMember
} = require("../controller/teamController");

const router = express.Router();

router.use(authmiddleware);
router.use(authorizedrole("admin"));
router.get("/", getTeamMembers);
router.post("/", createTeamMember);
router.patch("/:id", updateTeamMember);
router.delete("/:id", deleteTeamMember);

module.exports = router;

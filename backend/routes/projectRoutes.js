const express = require("express");
const authmiddleware = require("../middleware/authmiddleware");
const {
  getProjects,
  getProject,
  createProject,
  updateProject,
  deleteProject
} = require("../controller/projectController");

const router = express.Router();

router.use(authmiddleware);
router.get("/myprojects", getProjects);
router.get("/", getProjects);
router.post("/create", createProject);
router.post("/", createProject);
router.get("/:id", getProject);
router.put("/:id", updateProject);
router.patch("/:id", updateProject);
router.delete("/:id", deleteProject);

module.exports = router;

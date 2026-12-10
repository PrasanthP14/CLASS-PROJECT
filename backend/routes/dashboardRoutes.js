const express = require("express");
const authmiddleware = require("../middleware/authmiddleware");
const { getDashboardSummary } = require("../controller/dashboardController");

const router = express.Router();
router.use(authmiddleware);
router.get("/summary", getDashboardSummary);

module.exports = router;

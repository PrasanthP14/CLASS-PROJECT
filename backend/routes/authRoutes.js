
const express = require("express");
const router = express.Router();

const {
    registerUser,
    loginUser,
    getCurrentUser
} = require("../controller/authController");
const authmiddleware = require("../middleware/authmiddleware");

// Register new user
router.post("/register", registerUser);

// Login existing user
router.post("/login", loginUser);
router.get("/me", authmiddleware, getCurrentUser);

module.exports = router;

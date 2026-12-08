const express = require("express")
const router = express.Router();

const {registerUser, loginUser, getusers} = require("../controller/authController");
const authmiddleware = require("../middleware/authmiddleware");
const authorizedrole = require("../middleware/rolemiddleware");

router.post("/register",registerUser);
router.post("/login",loginUser);



module.exports = router;
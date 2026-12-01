const express = require("express")
const router = express.Router();

const {registerUser, loginUser, getusers} = require("../controller/usercontroller")

router.post("/register",registerUser);
router.post("/login",loginUser);
router.get("/getusers",getusers);

module.exports = router;

const express = require("express");
const router = express.Router();

const {
    getusers,
    getuserbyId,
    getMyProfile,
    updateMyProfile,
    updateuserprofile,
    uploadProfilePhoto,
    getProfilePhoto
} = require("../controller/userController");

const authmiddleware = require("../middleware/authmiddleware");
const authorizedrole = require("../middleware/rolemiddleware");
const upload = require("../middleware/uploadmiddleware");

// Get all users - Admin only
router.get(
    "/getusers",
    authmiddleware,
    authorizedrole("admin"),
    getusers
);

// Get user by ID - Login required
router.get(
    "/getuserbyid",
    authmiddleware,
    getuserbyId
);

router.get("/profile", authmiddleware, getMyProfile);
router.patch("/profile", authmiddleware, updateMyProfile);

// Update user profile - Admin only
router.patch(
    "/updateuser",
    authmiddleware,
    authorizedrole("admin"),
    updateuserprofile
);

// Upload profile photo
router.post(
    "/upload-profile-photo",
    authmiddleware,
    upload.single("profilePhoto"),
    uploadProfilePhoto
);

// Get profile photo
router.get(
    "/get-profile-photo",
    authmiddleware,
    getProfilePhoto
);

module.exports = router;

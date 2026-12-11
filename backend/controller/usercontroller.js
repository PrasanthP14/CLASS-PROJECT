
const User = require("../models/user");

const { PutObjectCommand } = require("@aws-sdk/client-s3");
const crypto = require("crypto");
const s3 = require("../config/s3");

const { GetObjectCommand } = require("@aws-sdk/client-s3");
const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");

// Get all users
const getusers = async (req, res) => {
    try {
        const users = await User.find().select("-password");

        res.status(200).json({
            success: true,
            message: "data fetched",
            data: users
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// Get user by ID
const getuserbyId = async (req, res) => {
    try {
        const userdata = await User.findById(req.user.id).select("-password");

        res.status(200).json({
            success: true,
            message: "data fetched successfully",
            data: userdata
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// Get my profile
const getMyProfile = async (req, res) => {
    try {
        const user = await User.findById(req.user.id).select("-password");

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        res.status(200).json({
            success: true,
            message: "Profile fetched successfully",
            data: user
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// Update my profile
const updateMyProfile = async (req, res) => {
    try {
        const { name, email, age } = req.body;
        const update = {};

        if (name !== undefined) update.name = name;
        if (email !== undefined) update.email = email;
        if (age !== undefined) update.age = age;

        if (Object.keys(update).length === 0) {
            return res.status(400).json({
                success: false,
                message: "No data to update"
            });
        }

        const user = await User.findByIdAndUpdate(
            req.user.id,
            update,
            {
                new: true,
                runValidators: true
            }
        ).select("-password");

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        res.status(200).json({
            success: true,
            message: "Profile updated successfully",
            data: user
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// Update user profile - Admin
const updateuserprofile = async (req, res, next) => {
    try {
        const { id, name, email, age } = req.body;

        const update = {};

        if (id === undefined) {
            return res.status(400).json({
                success: false,
                message: "need id to update"
            });
        }

        if (name !== undefined) update.name = name;
        if (email !== undefined) update.email = email;
        if (age !== undefined) update.age = age;

        if (Object.keys(update).length === 0) {
            return res.status(400).json({
                success: false,
                message: "No valid fields provided for update"
            });
        }

        console.log(update);

        const updateduser = await User.findByIdAndUpdate(
            id,
            update,
            {
                new: true,
                runValidators: true
            }
        ).select("-password");

        if (!updateduser) {
            return res.status(404).json({
                success: false,
                message: "no user id found"
            });
        }

        res.status(200).json({
            success: true,
            message: "data updated",
            data: updateduser
        });
    } catch (error) {
        next(error);
    }
};

// Upload profile photo
const uploadProfilePhoto = async (req, res, next) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Please upload an image"
            });
        }

        const fileExtension = req.file.mimetype.split("/")[1];
        const fileName = `profile-photos/${req.user.id}/${crypto.randomUUID()}.${fileExtension}`;

        const command = new PutObjectCommand({
            Bucket: process.env.AWS_S3_BUCKET_NAME,
            Key: fileName,
            Body: req.file.buffer,
            ContentType: req.file.mimetype
        });

        await s3.send(command);

        const updatedUser = await User.findByIdAndUpdate(
            req.user.id,
            {
                profilePhotoKey: fileName
            },
            {
                new: true
            }
        );

        if (!updatedUser) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Profile photo uploaded successfully",
            imageKey: fileName
        });

    } catch (error) {
        console.error("Profile photo upload error:", error);
        next(error);
    }
};

// Get profile photo
const getProfilePhoto = async (req, res) => {
    try {
        const user = await User.findById(req.user.id);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        if (!user.profilePhotoKey) {
            return res.status(404).json({
                success: false,
                message: "Profile photo not found"
            });
        }

        const command = new GetObjectCommand({
            Bucket: process.env.AWS_S3_BUCKET_NAME,
            Key: user.profilePhotoKey
        });

        const imageUrl = await getSignedUrl(s3, command, {
            expiresIn: 3600
        });

        return res.status(200).json({
            success: true,
            message: "Profile photo retrieved successfully",
            imageUrl
        });

    } catch (error) {
        console.error("Profile photo retrieval error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve profile photo"
        });
    }
};

// Export all functions
module.exports = {
    getusers,
    getuserbyId,
    getMyProfile,
    updateMyProfile,
    updateuserprofile,
    uploadProfilePhoto,
    getProfilePhoto
};

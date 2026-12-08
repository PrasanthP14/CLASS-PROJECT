const User = require("../models/user")

const { PutObjectCommand } = require("@aws-sdk/client-s3");
const crypto = require("crypto");
const s3 = require("../config/s3");

const { GetObjectCommand } = require("@aws-sdk/client-s3");

const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");


const getusers = async(req,res) => {
    try{
        const users = await User.find().select("-password")
        res.status(200).json({
            success: true,
            message: "data fetched",
            data: users
        })
    } catch(error){
        res.status(500).json({
            success: false,
            message: error.message
        })
    }
}

const getuserbyId = async (req, res) =>{
    try{
        const userdata = await User.findById(req.user.id).select("-password");
        
        res.status(200).json({
            success: true,
            message: "data fetched successfully",
            data: userdata
        })
    }catch(error){
        res.status(500).json({
            success:false,
            message: error.message
        })
    }
}

const updateuserprofile = async(req,res,next) => {
    try{
        const {id, name, email, age} = req.body;

        const update = {}
        if(id===undefined) {
            return res.status(400).json({
                success: false,
                message: "need id to update"
            })
        }
        if(name!==undefined) update.name=name;
        if(email!==undefined) update.email=email;
        if(age!==undefined) update.age=age;

        if(Object.keys(update).length===0){
            return res.status(400).json({
                success:false,
                message: "No valid fileds provided for update || no new data to update"
            })
        }
        console.log(update)
        const updateduser = await User.findByIdAndUpdate(
            id,
            update,
            {
                new: true,
                runValidators: true
            }
        ).select("-password")
        if(!updateduser){
            return res.status(404).json({
                success: false,
                message:"no user id found"
            })
        }
        res.status(200).json({
            success:true,
            message: "data updated",
            data: updateduser
        })
    }catch(error){
        next(error)
    }
}


const uploadProfilePhoto = async (req, res) => {
  try {
    // Check whether an image was uploaded
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please upload an image"
      });
    }

    // Generate a unique filename
    const fileExtension = req.file.mimetype.split("/")[1];
    const fileName = `profile-photos/${req.user.id}/${crypto.randomUUID()}.${fileExtension}`;

    // Upload image to S3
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

   next(error)
  }
};


const getProfilePhoto = async (req, res) => {
  try {
    // Find the authenticated user's document
    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found"
      });
    }

    // Check whether the user has uploaded a photo
    if (!user.profilePhotoKey) {
      return res.status(404).json({
        success: false,
        message: "Profile photo not found"
      });
    }

    // Create a command to retrieve the S3 object
    const command = new GetObjectCommand({
      Bucket: process.env.AWS_S3_BUCKET_NAME,
      Key: user.profilePhotoKey
    });

    // Generate a temporary URL valid for one hour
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

module.exports = {getusers, getuserbyId, updateuserprofile, uploadProfilePhoto, getProfilePhoto}
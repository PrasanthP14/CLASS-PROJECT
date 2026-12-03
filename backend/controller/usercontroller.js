const User = require("../models/user")

const getusers = async(req,res)=>{
    try{
        const users = await User.find().select("-password")
        res.status(200).json({
            success:true,
            message:"data fetched",
            data:users
        })
    }
catch(error){
    res.status(500).json({
        success:false,
        message:"data missing"
    });
}
}

const getuserbyid = async(req,res)=>{
    try{
        const userdata = await User.findById(req.user.id)
            .select("-password");

        if(!userdata){
            return res.status(404).json({
                success:false,
                message:"User not found"
            });
        }

        res.status(200).json({
            success:true,
            message:"data fetched successfully",
            data:userdata
        });
    }
    catch(error){
        res.status(500).json({
            success:false,
            message:error.message
        });
    }
}

module.exports = {getusers, getuserbyid};
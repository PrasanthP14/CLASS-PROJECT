const jwt = require("jsonwebtoken")
const User = require("../models/user")

const authmiddleware = async (req, res, next) => {
    try{
    if (!process.env.JWT_SECRET) {
        return res.status(503).json({
            success: false,
            message: "Authentication is not configured. Set JWT_SECRET in backend/.env and restart the backend."
        })
    }

    const authheader = req.headers.authorization;

    if(!authheader || !authheader.startsWith("Bearer ")){
        return res.status(401).json({
            success: false,
            message: "Access denied, Token required"
        })
    }

    const token = authheader.split(" ")[1]

    const decoded = jwt.verify(
        token,
        process.env.JWT_SECRET
    )

    const user = await User.findById(decoded.id).select("_id role isActive")

    if(!user){
        return res.status(401).json({
            success: false,
            message: "User account not found"
        })
    }
    if (!user.isActive) {
        return res.status(403).json({
            success: false,
            message: "This account has been deactivated"
        })
    }

    req.user = {
        id: user._id,
        role: user.role
    }

    next();

    }catch(error){
        if(error.name ==="TokenExpiredError" || error.name === "JsonWebTokenError"){
            return res.status(401).json({
                success: false,
                message: "Invalid or expired token"
            })
        }
        return res.status(500).json({
            success: false,
            message: "Authentication failed"
        })
    }

}

module.exports = authmiddleware
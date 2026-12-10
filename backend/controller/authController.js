const User = require("../models/user")
const bcrypt = require("bcrypt")
const jwt = require("jsonwebtoken")
const { timingSafeEqual } = require("crypto")
const dotenv = require("dotenv")
dotenv.config()

const adminKeyMatches = (providedKey, expectedKey) => {
    if (typeof providedKey !== "string" || !expectedKey) return false
    const provided = Buffer.from(providedKey, "utf8")
    const expected = Buffer.from(expectedKey, "utf8")
    return provided.length === expected.length && timingSafeEqual(provided, expected)
}

const registerUser = async(req, res, next) =>{
    try{
        const { name, email, password, age, confirmPassword } = req.body || {}
        const normalizedName = typeof name === "string" ? name.trim() : ""
        const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : ""
        const numericAge = Number(age)

        if (!normalizedName || !normalizedEmail || !password) {
            return res.status(400).json({ success: false, message: "Name, email, and password are required" })
        }
        if (normalizedName.length < 3) {
            return res.status(400).json({ success: false, message: "Name must contain at least 3 characters" })
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
            return res.status(400).json({ success: false, message: "Enter a valid email address" })
        }
        if (typeof password !== "string" || password.length < 8) {
            return res.status(400).json({ success: false, message: "Password must contain at least 8 characters" })
        }
        if (confirmPassword !== undefined && password !== confirmPassword) {
            return res.status(400).json({ success: false, message: "Passwords do not match" })
        }
        if (age !== undefined && age !== "" && (!Number.isInteger(numericAge) || numericAge < 18)) {
            return res.status(400).json({ success: false, message: "Age must be at least 18" })
        }

        const existinguser = await User.findOne({ email: normalizedEmail })
        if(existinguser){
            return res.status(409).json({
                success: false,
                message: "user already exists",
                data: normalizedEmail
            })
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const data = new User({
            name: normalizedName,
            email: normalizedEmail,
            password: hashedPassword,
            age: age === undefined || age === "" ? undefined : numericAge,
            role: "user"
        })
        await data.save()

        res.status(201).json({
    success: true,
    message: "Data stored successfully",
    data: {
        id: data._id,
        name: data.name,
        email: data.email,
        age: data.age
    }
});

    }catch(error){

        if(error.name === "ValidationError"){
            return res.status(400).json({
                success: false,
                message: error.message
            })
        }

        if(error.code === 11000){
            return res.status(409).json({
                success: false,
                message: "Email already exists"
            })
        }

        next(error)
    }
}


const loginUser = async(req,res,next) => {
    try{
        const { email, password, requestedRole, adminKey } = req.body || {};
        if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
            return res.status(400).json({ success: false, message: "Email and password are required" })
        }
        if (requestedRole !== undefined && !["admin", "user"].includes(requestedRole)) {
            return res.status(400).json({ success: false, message: "Select a valid account type" })
        }
        if (!process.env.JWT_SECRET) {
            return res.status(503).json({
                success: false,
                message: "Authentication is not configured. Set JWT_SECRET in backend/.env and restart the backend."
            })
        }
        if (requestedRole === "admin" && !process.env.ADMIN_KEY) {
            return res.status(503).json({
                success: false,
                message: "Admin login is not configured. Set ADMIN_KEY in backend/.env and restart the backend."
            })
        }
        if (requestedRole === "admin" && (typeof adminKey !== "string" || !adminKey)) {
            return res.status(400).json({ success: false, message: "Admin Key is required for Admin Login" })
        }
    const user = await User.findOne({ email: email.trim().toLowerCase() })
    if(!user){
        return res.status(401).json({
            success: false,
            message: "Invalid email or password"
        })
    }

    const validpassword = await bcrypt.compare(
        password, user.password
    )

    if(!validpassword){
        return res.status(401).json({
            success: false,
            message: "Invalid email or password"
        })
    }
    if (!user.isActive) {
        return res.status(403).json({ success: false, message: "This account has been deactivated" })
    }
    if (!["admin", "user"].includes(user.role)) {
        return res.status(403).json({
            success: false,
            message: "This account has an unsupported stored role. A trusted operator must correct it."
        })
    }
    if (requestedRole && user.role !== requestedRole) {
        const message = requestedRole === "admin" && user.role === "user"
            ? "This account is registered as a User. A trusted operator must provision an Admin account."
            : "This account does not have the selected role"
        return res.status(403).json({ success: false, message })
    }
    if (user.role === "admin") {
        if (!process.env.ADMIN_KEY) {
            return res.status(503).json({
                success: false,
                message: "Admin login is not configured. Set ADMIN_KEY in backend/.env and restart the backend."
            })
        }
        if (!adminKey) {
            return res.status(400).json({ success: false, message: "Admin Key is required for Admin Login" })
        }
        if (!adminKeyMatches(adminKey, process.env.ADMIN_KEY)) {
            return res.status(401).json({ success: false, message: "Invalid Admin Key" })
        }
    }
    const token = jwt.sign(
        {
            id: user._id,
            role: user.role
        },
        process.env.JWT_SECRET,{
            expiresIn: "1d"
        }
    )
    res.status(200).json({
        success: true,
        message: "login success",
        token: token,
        user: {
            id: user._id,
            name: user.name,
            email: user.email,
            age: user.age,
            role: user.role
        }
    })
    } catch(error){
        next(error)
    }
}

const getCurrentUser = async (req, res, next) => {
    try {
        const user = await User.findById(req.user.id).select("-password");
        if (!user) return res.status(404).json({ success: false, message: "User not found" });
        res.status(200).json({ success: true, data: user });
    } catch (error) {
        next(error);
    }
}

module.exports = {registerUser, loginUser, getCurrentUser}
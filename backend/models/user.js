const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        minlength: [3, "Name should be minimum of 3 char"]
    },
    email: {
        type: String,
        required: [true, "email is required"],
        unique: true,
        lowercase: true,
        trim: true

    },
    password:{
        type: String,
        required: true,
        minlength: 8
    },
    age: {
        type: Number,
        min: 18,
        default: null
    },
    role : {
        type: String,
        enum: ["admin", "user"],
        default: "user"
    },
    isActive: {
        type: Boolean,
        default: true
    },
    teamOwner: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null
    },
    designation: {
        type: String,
        trim: true,
        default: "",
        maxlength: 100
    },
    department: {
        type: String,
        trim: true,
        default: "",
        maxlength: 100
    },
    contactNumber: {
        type: String,
        trim: true,
        default: "",
        maxlength: 40
    },
    availability: {
        type: String,
        enum: ["Available", "Busy", "Unavailable"],
        default: "Available"
    },
    profilePhotoKey:{
        type: String,
        default: null
    }
})

module.exports = mongoose.model("User", userSchema);
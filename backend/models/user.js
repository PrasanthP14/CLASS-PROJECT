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
        minlength: 10
    },
    age: {
        type: Number,
        min: 18,
        required: true
    },
    role : {
        type: String,
        default: "user"
    },
    profilePhotoKey:{
        type: String,
        default: null
    }
})

module.exports = mongoose.model("User", userSchema);
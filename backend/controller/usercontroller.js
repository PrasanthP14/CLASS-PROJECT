
const User = require('../models/user');

const registerUser = async (req, res) => {
    try {
        const { name, email, password, age } = req.body;

        const data = new User({
            name,
            email,
            password,
            age
        });

        await data.save();

        res.status(200).json({
            success: true,
            message: "Data stored successfully",
            data: data
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Registration failed",
            data: error.message
        });
    }
};

module.exports = { registerUser };

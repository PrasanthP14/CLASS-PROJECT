const User = require("../models/user")
const bcrypt = require("bcrypt")
const JWT = require("jsonwebtoken")

const registerUser = async (req, res) => {
    try {
        const { name, email, password, age } = req.body

       if (!name || !email || !password || !age) {
          return res.status(400).json({
            success: false,
             message: "All fields are Required"
            })
        }

        const existingUser = await User.findOne({ email })

        if (existingUser) {
            return res.status(400).json({
                success: false,
                exist: true,
                message: "User already exists",
                data: email
            })
        }
        const hashedpassword = await bcrypt.hash(password,14);

        const data = new User({
            name,
            email,
            password:hashedpassword,
            age
        })

        await data.save()

        return res.status(200).json({
            success: true,
            message: "Data stored successfully",
            data: data
        })

    } catch (error) {
    if (error.name === "ValidationError") {
        return res.status(400).json({
            success: false,
            message: "Validation error",
            data: error.message
        });
    }

    if (error.code === 11000) {
        return res.status(409).json({
            success: false,
            message: "Email already exists",
            data: error.message
        });
    }

    return res.status(500).json({
        success: false,
        message: "Registration failed",
        data: error.message
    });
}
}



const loginUser = async (req, res) => {
    try {
        const { email, password } = req.body;
        const user = await User.findOne({ email });

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "No user found"
            });
        }

        const validpassword = await bcrypt.compare(
            password,user.password
        )
        if (!validpassword) {
            return res.status(400).json({
                success: false,
                message: "Password is wrong"
            });
        }
       
        const token = JWT.sign({
            id : user._id,
            role:user.role
        },
        process.env.JWT_SECRET,{
            expiresIn:process.env.JWT_EXPIRES
        }   
     )
     console.log(token)


        return res.status(200).json({
            success: true,
            message: "Login success",
            token :token,
            data: {
                id: user._id,
                name: user.name,
                
                email: user.email,
                age: user.age
            }
        });

    } catch (error) {
    return res.status(500).json({
        success: false,
        message: "Login failed",
        data: error.message
    });
}
}

module.exports = { registerUser, loginUser};
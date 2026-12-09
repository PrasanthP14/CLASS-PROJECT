const User = require("../models/user")
const bcrypt = require("bcrypt")
const jwt = require("jsonwebtoken")
const dotenv = require("dotenv")
dotenv.config()

const registerUser = async(req, res, next) =>{
    try{
        const { name, email, password, age} = req.body

         if(!name || !email || !password || !age){
           return res.status(400).json({
            success: false,
                message: "all fields are required"
           })
     }

        const existinguser = await User.findOne({email})
        console.log(existinguser)
        if(existinguser){
            return res.status(409).json({
                success: false,
                message: "user already exists",
                data: email
            })
        }

        const hasedpassword = await bcrypt.hash(password, 10);
        const data = new User({
            name,
            email,
            password: hasedpassword,
            age
        })
        console.log(data)
        await data.save()
        console.log("after save")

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
        const {email, password} = req.body;
    const user = await User.findOne({email})
    if(!user){
        return res.status(400).json({
            success: false,
            message: "no user id found"
        })
    }

    const validpassword = await bcrypt.compare(
        password, user.password
    )

    if(!validpassword){
        return res.status(400).json({
            success: false,
            message: "password is wrong"
        })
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
    console.log(token)

    res.status(200).json({
        success: true,
        message: "login success",
        token: token,
        user: {
            id: user._id,
            name: user.name,
            email: user.email,
            age: user.age
        }
    })
    } catch(error){
        next(error)
    }
}



module.exports = {registerUser, loginUser}
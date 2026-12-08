const express = require("express")
const cors = require("cors")
const connectDB = require("./config/db")
const dotenv = require("dotenv")
dotenv.config()
connectDB()
const userRoutes = require("./routes/userRoutes")
const authRoutes = require("./routes/authRoutes")
const errormiddleware = require("./middleware/errorhandlingmiddleware.js");
const limiter = require("./middleware/ratelimitmiddleware.js");

const app = express()
const allowedorigin=[
    "http://localhost:5173"
]
const corsOperaton={
    origin:function(origin,callback){
        if(!origin){
            return callback(null,true)
        }
        if(allowedorigin.includes(origin)){
            callback(null,true);
        }else{
            callback(new error("Not allowed by cors"))
        }
    },
    method:["GET","POST","PUT","DELETE","PATCH"],
allowedHeader:["Content-type","Authorization"]

}

app.use(cors(corsOperaton))
app.use(express.json())
app.use(limiter)
app.use("/api/users",limiter, userRoutes);
app.use("/api/users", limiter,authRoutes);
app.use(errormiddleware);
app.listen(5001,()=>{
    console.log("Server is running on port 5001")
})
const dotenv = require("dotenv");
dotenv.config();

const express = require("express");
const cors = require("cors");

const connectDB = require("./config/db");

const userRoutes = require("./routes/userRoutes");
const authRoutes = require("./routes/authRoutes");
const taskRoutes = require("./routes/taskRoutes");
const teamRoutes = require("./routes/teamRoutes");
const teamWorkspaceRoutes = require("./routes/teamWorkspaceRoutes");
const projectRoutes = require("./routes/projectRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const notificationRoutes = require("./routes/notificationRoutes");

const limiter = require("./middleware/ratelimitmiddleware");
const authLimiter = limiter.authLimiter;
const errormiddleware = require("./middleware/errorhandlingmiddleware");

const app = express();

const allowedorigins = ["http://localhost:5173","https://fsd-mern-indol.vercel.app"];

const corsOptions = {
    origin: function (origin, callback) {
        if (!origin ) {
            return callback(null, true);
        }
        if( allowedorigins.includes(origin)){
            callback(null,true);
        }
        else {
            return callback(new Error("Not allowed by CORS"));
        }
    },
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH"],
    allowedHeaders: ["Content-Type", "Authorization"]
};

app.use(cors(corsOptions));
app.use(express.json());
app.use(limiter);
app.use("/api/auth", authLimiter);
app.use("/api/users",userRoutes);
app.use("/api/auth",authRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/team", teamRoutes);
app.use("/api/teams", teamWorkspaceRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/notifications", notificationRoutes);

app.use(errormiddleware);

const startServer = async () => {
    try {
        await connectDB();
        app.listen(5001, () => {
            console.log("Server is running on port 5001");
        });
    } catch (error) {
        console.error(`Server startup failed (${error.name}): MongoDB connection could not be established. Check backend configuration and database availability.`);
        process.exitCode = 1;
    }
};

startServer();
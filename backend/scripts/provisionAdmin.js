const path = require("path");
const readline = require("readline");
const mongoose = require("mongoose");
const User = require("../models/user");

require("dotenv").config({ path: path.resolve(__dirname, "..", ".env") });

const prompt = (rl, question) => new Promise(resolve => rl.question(question, resolve));

async function provisionAdmin() {
  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI is required in backend/.env.");
  }
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is required in backend/.env.");
  }

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    const email = (await prompt(rl, "Existing account email to provision as Admin: ")).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error("Enter a valid account email.");
    }

    try {
      await mongoose.connect(process.env.MONGO_URI);
    } catch {
      throw new Error("Unable to connect to MongoDB. Check MONGO_URI and database availability.");
    }
    const user = await User.findOne({ email });
    if (!user) {
      throw new Error("No account found. Register the account first, then run this command again.");
    }
    if (!user.isActive) {
      throw new Error("This account is deactivated. Reactivate it through the trusted account process first.");
    }
    const storedRole = typeof user.role === "string" ? user.role.trim().toLowerCase() : "";
    if (storedRole === "admin" && user.role === "admin") {
      console.log("This account is already provisioned as Admin.");
      return;
    }
    if (storedRole === "admin") {
      const confirmation = await prompt(rl, `Type NORMALIZE ${email} to correct the stored role value: `);
      if (confirmation !== `NORMALIZE ${email}`) {
        throw new Error("Confirmation did not match; no account changes were made.");
      }
      user.role = "admin";
      await user.save();
      console.log("The stored Admin role was normalized.");
      return;
    }
    if (storedRole !== "user") {
      throw new Error("Only an existing User account can be provisioned as Admin.");
    }

    const confirmation = await prompt(rl, `Type PROMOTE ${email} to grant Admin access: `);
    if (confirmation !== `PROMOTE ${email}`) {
      throw new Error("Confirmation did not match; no account changes were made.");
    }

    user.role = "admin";
    await user.save();
    console.log("Admin role provisioned. The account must use the configured Admin Key to sign in.");
    if (!process.env.ADMIN_KEY) {
      console.warn("Admin login is not configured. Set ADMIN_KEY in backend/.env and restart the backend.");
    }
  } finally {
    rl.close();
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  }
}

provisionAdmin().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});

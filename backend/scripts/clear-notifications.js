require("dotenv").config();

const { connectDB, closeDB } = require("../config/database");

async function clearNotifications() {
  try {
    const db = await connectDB();
    const result = await db.collection("notifications").deleteMany({});

    console.log(`Deleted ${result.deletedCount} notification(s).`);
  } catch (error) {
    console.error("Failed to clear notifications:", error);
    process.exitCode = 1;
  } finally {
    await closeDB().catch((error) => {
      console.error("Failed to close MongoDB connection:", error);
      process.exitCode = 1;
    });
  }
}

clearNotifications();

const Router = require("./Router");
const authRoutes = require("./routes/authRoute");
const notificationRoutes = require("./routes/notificationRoutes");
const postRoutes = require("./routes/postsRoute");
const profilePicRoute = require("./routes/profilePicRoute");
const {userRoutes} = require("./routes/userRoutes");
const workoutRoutes = require("./routes/workoutRoutes");

const router = new Router();
authRoutes(router);
userRoutes(router);
profilePicRoute(router);
postRoutes(router);
workoutRoutes(router);
// notificationRoutes(router)
module.exports = router;
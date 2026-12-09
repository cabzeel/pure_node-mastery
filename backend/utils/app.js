const CommentModel = require("../models/comment");
const NotificationModel = require("../models/notification");
const PostModel = require("../models/post");
const SessionModel = require("../models/session");
const UserModel = require("../models/user");
const WorkoutModel = require("../models/workout");

async function createApp(db) {
    const users = await UserModel(db);
    const sessions = await SessionModel(db);
    const posts = await PostModel(db);
    const comments = await CommentModel(db);
    const notifications = await NotificationModel(db);
    const workouts = await WorkoutModel(db);
    return {users, sessions, posts, comments, notifications, workouts}
}

module.exports = createApp
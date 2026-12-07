const sessionModel = require("../models/session");
const UserModel = require("../models/user")

async function createApp(db) {
    const users = await UserModel(db);
    const sessions = await sessionModel(db);
    return {users, sessions}
}

module.exports = createApp
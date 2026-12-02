const { writeToDB } = require("../utils/db");
const { error404, unauthorizedHandler } = require("../utils/responses");
const { PUBLIC_DIR, SESSIONS_DB, USERS_DB, IDLE_TIMEOUT, MAX_SESSION_LIFESPAN, SESSIONS_DB_FILE } = require("../utils/state");
const AppError = require("./AppError");

async function extractTokenAndUser(req, res, next) {
    const authHeader = req.headers['authorization'];
    if(!authHeader) {
        throw new AppError(404, 'missing auth headers')
    }
    const [scheme, tokenParam] = authHeader.split(' ');
    if(scheme !== 'Bearer' || !tokenParam) {
        return unauthorizedHandler(res, PUBLIC_DIR);
    }
    const session = SESSIONS_DB[tokenParam];
    if(!session) {
        throw new AppError(401, 'Unauthorized access....');
    }

    const now = Date.now();
    const idleExpired = now - session.lastActivity > IDLE_TIMEOUT;
    const isExpired = now > session.absoluteExpiresAt;
    if(idleExpired || isExpired) {
        //delete session
        delete SESSIONS_DB[session];
        await writeToDB(SESSIONS_DB_FILE, SESSIONS_DB)
    }
    session.lastActivity = now;
    session.expiresAt = now + IDLE_TIMEOUT;
    await writeToDB(SESSIONS_DB_FILE, SESSIONS_DB)

    const user = USERS_DB.find(user => user.email === session.email);
    if(!user) {
        throw new AppError(401, 'user not found')
    }
    req.user = user;
    req.tokenParam = tokenParam;
    req.session = session;
    next();
}

module.exports = extractTokenAndUser
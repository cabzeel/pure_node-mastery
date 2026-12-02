const fs = require('fs');
const fsP = require('fs').promises;
const { SESSIONS_DB, SESSIONS_DB_FILE, USERS_DB, USERS_DB_FILE, POSTS_DB, POSTS_DB_FILE, WORKOUTS_DB, WORKOUTS_DB_FILE, SESSION_LIFESPAN, IDLE_TIMEOUT, MAX_SESSION_LIFESPAN } = require('./state');
const crypto = require('crypto');
const AppError = require('../middleware/AppError');

function dbLogicPrimer(db, filePath) {
  if (fs.existsSync(filePath)) {
    try {
      const data = fs.readFileSync(filePath, "utf8");

      if (data.trim() != "") {
        const parsedData = JSON.parse(data);
        if (Array.isArray(parsedData)) {
          db.push(...parsedData);
        } else {
          Object.assign(db, parsedData);
        }
        return true;
      }
    } catch (error) {
      console.error(`Error loading database at ${filePath}:`, error.message);
      clearDatabase(db);
      return false;
    }
  }
}

function clearDatabase(db) {
  if (Array.isArray(db)) {
    db.length = 0;
  } else {
    for (const key in db) {
      delete db[key];
    }
  }
}


async function writeToDB(db_file, db, callback) {
  try {
    await fsP.writeFile(db_file, JSON.stringify(db, null, 2));
    if (callback) return callback(null)
    
  } catch (error) {
    console.error(error);
    if(callback) return callback(error);
    throw new AppError(500, 'something went wrong')
  }
}

async function clearExpiredTokens() {
  let count = 0;
  for (const [token, { absoluteExpiresAt, expiresAt }] of Object.entries(SESSIONS_DB)) {
    const isAbsoluteExpired = Date.now() > absoluteExpiresAt;
    const isIdleExpired = Date.now() > expiresAt;
    if (isIdleExpired || isAbsoluteExpired) {
      delete SESSIONS_DB[token];
      count++;
    }
  }
  if (count === 0) {
    console.log("no expired tokens");
  } else {
    await writeToDB(SESSIONS_DB_FILE, SESSIONS_DB);
  }
}

function deleteTokens(userEmail) {
  const tokensToDelete = [];
  for(const [token, {email}] of Object.entries(SESSIONS_DB)) {
    if(userEmail === email) {
      tokensToDelete.push(token);
    }
  }
  for(const token of tokensToDelete) {
    delete SESSIONS_DB[token];
  }
}

function createToken(email) {
  const token = crypto.randomBytes(32).toString('hex');
  SESSIONS_DB[token] = {
    email: email,
    createdAt: Date.now(),
    lastActivity: Date.now(),
    expiresAt: Date.now() + IDLE_TIMEOUT,
    absoluteExpiresAt: Date.now() + MAX_SESSION_LIFESPAN
  }

  return {token, session: SESSIONS_DB[token]}
}

function loadDatabases() {
  dbLogicPrimer(USERS_DB, USERS_DB_FILE);
  dbLogicPrimer(SESSIONS_DB, SESSIONS_DB_FILE);
  dbLogicPrimer(POSTS_DB, POSTS_DB_FILE);
  dbLogicPrimer(WORKOUTS_DB, WORKOUTS_DB_FILE);
}


module.exports = {clearDatabase, clearExpiredTokens, dbLogicPrimer, writeToDB, deleteTokens, createToken, loadDatabases}
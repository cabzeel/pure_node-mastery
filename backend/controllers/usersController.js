const { passwordHash, timingsafeEqual } = require("../utils/auth");
const { writeToDB, deleteTokens, createToken, createSession } = require("../utils/db");
const { getRequestData } = require("../utils/parser");
const { status200 } = require("../utils/responses");
const crypto = require("crypto");
const {
  USERS_DB,
  USERS_DB_FILE,
  SESSIONS_DB,
  SESSIONS_DB_FILE,
} = require("../utils/state");
const AppError = require("../middleware/AppError");

function getUser({req, res, next, db}) {
  const { user } = req;
  return status200(res, () => {
    return JSON.stringify({
      success: true,
      user: { name: user.name, email: user.email, id: user._id, imageUrl: user.picMetaData.filepath }
    });
  });
}

function getUserFromQuery({req, res, db}) {
  const {query, user} = req;
  const {q} = query;
  if(!user) {
    throw new AppError(403, 'Forbidden')
  }
  let users = [];
  for(const [_, user] of Object.entries(USERS_DB)) {
    if(user.name.toLowerCase().startsWith(q.toLowerCase())) {
      const fetchedUser = {
        name: user.name,
        iagePath: user.picMetaData.filepath,
        id: user._id
      }
      users.push(fetchedUser)
    }
  }
  
  if(users.length === 0) {
    throw new AppError(404, 'Error locating user');
  }
  return status200(res, () => {
    return JSON.stringify({success: true, users})
  })
}

async function updateUserInfo({req, res, next, db}) {
  const { headers, user, session } = req;
  const {users, sessions} = db
  if (headers["content-type"] !== "application/json") {
    throw new AppError(415, "Unexpected Content Type");
  }

  const data = await getRequestData(req, res);
  if (!data) {
    throw new AppError(400, "Missing required arguments");
  }
  const { name, email } = JSON.parse(data);
  const existingUser = users.findOne({email : email.trim().toLowerCase()});

  if (existingUser && existingUser.email !== session.email) {
    throw new AppError(409, "Email already taken");
  }
  const updates = { name: name, email: email.trim().toLowerCase() };
  Object.assign(user, updates);
  await users.updateOne(user)
    
  await sessions.deleteMany({email: session.email})
  const result = createSession(user.email);
  await sessions.insertOne(result);
  return status200(res, () => {
    return JSON.stringify({
      success: true,
      message: "user updated successfully",
      user: { id: user._id, name: user.name, email: user.email, token },
    });
  });
}

async function deleteUser({req, res, next, db}) {
  const { user, session } = req;
  const index = USERS_DB.findIndex((user) => user.email === session.email);

  if (index === -1) {
    throw new AppError(404, "User not found");
  }

  USERS_DB.splice(index, 1);

  writeToDB(USERS_DB_FILE, USERS_DB, (err) => {
    if (err) {
      throw new AppError(500, "something went wrong");
    }
    deleteTokens(user.email);

    writeToDB(SESSIONS_DB_FILE, SESSIONS_DB, (err) => {
      if (err) {
        throw new AppError(500, "something went wrong");
      }
      return status200(res, () => {
        return JSON.stringify({
          success: true,
          message: "user deleted successfully",
        });
      });
    });
  });
}

async function updatePassword({req, res, db}) {
  const { method, headers, user } = req;
  if (method !== "PATCH") {
    throw new AppError(405, "Method not Allowed");
  }

  if (headers["content-type"] !== "application/json") {
    throw new AppError(415, "Unexpected Content Type");
  }

  if (!user) {
    throw new AppError(401, "Invalid Credentials");
  }
  const data = await getRequestData(req, res);
  if (!data) {
    throw new AppError(400, "Missing required arguments");
  }

  const { currentPassword, newPassword } = JSON.parse(data);

  if (!currentPassword || !newPassword) {
    throw new AppError(400, "Missing required arguments");
  }

  const hashedPassword = await passwordHash(currentPassword, user.salt);
  const isEqual = timingsafeEqual(hashedPassword, user.password);

  if (!isEqual) {
    throw new AppError(400, "Invalid password");
  }

  const salt = crypto.randomBytes(16).toString("hex");
  const updatedPassword = await passwordHash(newPassword, salt);

  const updated = { password: updatedPassword, salt: salt };
  Object.assign(user, updated);

  writeToDB(USERS_DB_FILE, USERS_DB, (err) => {
    if (err) {
      throw new AppError(500, "something went wrong");
    }

    status200(res, () => {
      return JSON.stringify({
        success: true,
        message: "password updated successfully",
      });
    });
  });
}

module.exports = { updateUserInfo, getUser, deleteUser, updatePassword, getUserFromQuery };

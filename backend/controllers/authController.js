const { passwordHash, timingsafeEqual } = require("../utils/auth");
const { getRequestData } = require("../utils/parser");
const { status200 } = require("../utils/responses");
const crypto = require("crypto");
const { createSession } = require("../utils/db");
const AppError = require("../middleware/AppError");

async function signUp({req, res, db}) {
  const {sessions, users} = db
  const { method, url, headers } = req;

  if (method !== "POST") {
    throw new AppError(405, "Method not Allowed");
  }

  if (headers["content-type"] !== "application/json") {
    throw new AppError(415, "Unexpected Content Type");
  }
  //get request data..
  const body = await getRequestData(req, res);

  const parsedData = JSON.parse(body);
  const { name, email, password } = parsedData;
  //verify if user containing said email exists..
  const existingUser =  await users.findOne({email: email});

  if (existingUser) {
    throw new AppError(409, "User already exists");
  }
  // create user object
  const salt = crypto.randomBytes(16).toString("hex");
  const hashedPassword = await passwordHash(password, salt);
  //prepare path for future profile pic upload
  const picMetaData = {
    filepath: process.env.DEFAULT_PROFILE_IMAGE_URL || "",
    publicId: process.env.DEFAULT_PROFILE_IMAGE_PUBLIC_ID || "",
    id: "",
    size: 0,
  };
  const user = {
    name: name.trim(),
    email: email.trim().toLowerCase(),
    password: hashedPassword,
    salt,
    picMetaData,
    bio: '',
    heightCm: 0,
    weightKg: 0,
    goal: '',
    fitnessLevel: ''
  };
  users.insertOne(user);
  //write to file
    //create a token for the user...
  const session = createSession(email)
  sessions.insertOne(session);
  return status200(res, () => {
    return JSON.stringify({
      success: true,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        token: session.token,
        imageUrl: picMetaData.filepath,
        bio: '',
        heightCm: 0,
        weightKg: 0,
        goal: '',
        level: ''
      },
    });
  });
}

async function logIn({req, res, db}) {
  const {users, sessions} = db;
  const { headers, method } = req;
  if (method !== "POST") {
    throw new AppError(405, "Method not Allowed");
  }

  if (headers["content-type"] !== "application/json") {
    throw new AppError(415, "Unexpected content type");
  }

  const body = await getRequestData(req, res);

  const { email, password } = JSON.parse(body);
  if (!email || !password) {
    throw new AppError(400, "Missing required arguments");
  }
  //check if user exists
  const user = await users.findOne({email});
  if (!user) {
    throw new AppError(401, "Invalid Credentials");
  }

  const hashedPassword = await passwordHash(password, user.salt);
  const isEqual = timingsafeEqual(user.password, hashedPassword);
  if (!isEqual) {
    throw new AppError(401, "Invalid Credentials");
  }
  const count = await sessions.countDocuments({email});
  if(count >= 3) {
    throw new AppError(400, 'Multiple sessions already active. Logout from a previous device to proceed');
  }
  const session = createSession(user.email);
  await sessions.insertOne(session);
  status200(res, () => {
      return JSON.stringify({
        success: true,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          token: session.token,
          imageUrl: user.picMetaData?.filepath || process.env.DEFAULT_PROFILE_IMAGE_URL || "",
        },
      });
  });
    return;
}

async function logOut({req, res, next, db}) {
  const { method, user, session } = req;
  const {sessions} = db
  if (method !== "POST") {
    throw new AppError(405, "Method not Allowed");
  }
  await sessions.deleteOne({session});
  status200(res, () => {
    return JSON.stringify({ success: true, message: "logout successful" });
  });
}

module.exports = { signUp, logIn, logOut };

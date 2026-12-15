const path = require("path");
const AppError = require("../middleware/AppError");
const multipartStreamParser = require("../middleware/multipart_processor");
const optimizeImg = require("../middleware/optimizeImg");
const { byteSizeHandler } = require("./responses");
const {
  MAX_BYTE_SIZE,
  CATEGORY_LIST,
  PUBLIC_DIR,
  MIME_TYPES,
} = require("./state");
const Notification = require("../middleware/Notification");
const fsP = require("fs").promises;

function getRequestData(req, res) {
  return new Promise((resolve, reject) => {
    let body = "";
    let bodyLength = 0;

    req.on("data", (chunk) => {
      bodyLength += chunk.length;
      if (bodyLength > MAX_BYTE_SIZE) {
        byteSizeHandler(req, res);
        req.destroy();
        return reject(new Error("maximum byte size exceeded"));
      }
      body += chunk;
    });

    req.on("end", () => {
      if (req.destroyed) return;
      resolve(body);
    });

    req.on("error", (err) => {
      reject(err);
    });
  });
}

//handle image uploads..receive the data, verify if data is an image
async function processImg(req, res) {
  try {
    const parser = new multipartStreamParser(req, res);
    const data = await parser.startParsing();
    const uploadedImage = await optimizeImg(data.filepath, "profilePic");
    data.filepath = uploadedImage.filepath;
    data.publicId = uploadedImage.publicId;
    data.width = uploadedImage.width;
    data.height = uploadedImage.height;
    data.format = uploadedImage.format;
    return data;
  } catch (error) {
    console.error(error.message);
    throw new AppError(500, error.message);
  }
}
async function cleanAndValidateFields(data) {
  let { title, body, category, allowComments, tags } = data;
  if (
    typeof title !== "string" ||
    typeof body !== "string" ||
    !Array.isArray(JSON.parse(tags))
  ) {
    throw new AppError(400, "Unexpected data type");
  }
  if (
    title.length < 3 ||
    title.length > 100 ||
    body.length < 10 ||
    body.length > 2000
  ) {
    throw new AppError(400, "Invalid payload size");
  }
  title = title.trim();
  body = body.trim();
  //category
  if (!CATEGORY_LIST.includes(category)) {
    throw new AppError(400, "unrecognized category");
  }
  category.trim();
  allowComments === "true" ? (allowComments = true) : (allowComments = false);
  //tags
  tags = JSON.parse(tags);
  tags = [
    ...new Set(
      tags
        .map((tag) =>
          tag
            .toLowerCase()
            .replace(/[^a-z0-9-]/g, "")
            .slice(0, 20),
        )
        .filter(Boolean),
    ),
  ].slice(0, 5);
  const result = { title, body, category, allowComments, tags };
  return result;
}

async function sanitizeWorkoutLogs(req, res) {
  const data = await getRequestData(req, res);
  let { title, date, exercises, duration, effort, notes } = JSON.parse(data);
  //type match guard
  if (
    typeof title !== "string" ||
    typeof date !== "string" ||
    !Array.isArray(exercises)
  ) {
    throw new AppError(400, "Invalid data format");
  }

  if (title.length < 3 || title.length > 30) {
    throw new AppError(400, "invalid title length");
  }
  title.trim();
  if (date.length !== 10) {
    throw new AppError(400, "unexpected date characters");
  }

  for (const exercise of exercises) {
    if (typeof exercise !== "object") {
      throw new AppError(400, "Invalid data format");
    }
    if (exercise.sets && !Array.isArray(exercise.sets)) {
      throw new AppError(400, "Invalid data format");
    }
  }
  //duration
  if (duration === undefined) {
    duration = 0;
  }
  if (typeof duration !== "number") {
    throw new AppError(400, "invalid data format");
  }
  //effort
  if (effort === undefined) {
    effort = 0;
  } else if (typeof effort !== "number") {
    throw new AppError(400, "Invalid data format");
  }

  //notes
  if (notes === undefined) {
    notes = "";
  } else if (typeof notes !== "string") {
    throw new AppError(400, "Invalid data format");
  }
  return { title, date, exercises, duration, effort, notes };
}

//file serving function
async function fileServingFunctionality(req, res) {
  const { url } = req;
  const filename = url === "/" ? "/signup.html" : url;
  const filepath = path.join(PUBLIC_DIR, filename);
  const ext = path.extname(filepath);
  const contentType = MIME_TYPES[ext] || "application/octet";

  try {
    const data = await fsP.readFile(filepath);
    res.writeHead(200, { "content-type": contentType });
    return res.end(data);
  } catch (error) {
    if (error.code === "ENOENT") {
      const notFoundPage = await fsP.readFile(
        path.join(PUBLIC_DIR, "404.html"),
      );
      res.writeHead(404, { "content-type": "text/html" });
      return res.end(notFoundPage);
    }

    // Only log unexpected server errors (not normal 404s)
    console.error(error);
    res.writeHead(500, { "content-type": "text/plain" });
    return res.end("500 Internal Server Error");
  }
}

function pagination(db, reqLimit, reqOffset) {
  let limit, offset;
  const limitNum = Number(reqLimit);
  const offsetNum = Number(reqOffset);
  //handle limit
  if (
    Number.isNaN(limitNum) ||
    limitNum > 20 ||
    limitNum < 1 ||
    !Number.isInteger(limitNum) ||
    reqLimit === undefined ||
    reqLimit === ""
  ) {
    limit = 20;
  } else {
    limit = limitNum;
  }

  if (
    Number.isNaN(offsetNum) ||
    !Number.isInteger(offsetNum) ||
    reqOffset === undefined ||
    reqOffset === ""
  ) {
    offset = 0;
  } else {
    offset = offsetNum;
  }
  const data = db.slice(offset, limit + offset);
  const total = db.length;
  const hasNextPage = total > limit + offset ? true : false;
  return { data, limit, offset, total, hasNextPage };
}

function sendNotification({ message, type, actorId, resourceId, recipientId }) {
  const notification = new Notification({
    message,
    type,
    actorId,
    resourceId,
    recipientId,
  });
  return notification;
}

async function validateUserProfileFields(data) {
  let {name, email, bio, heightCm, weightKg, goal, fitnessLevel} = data;
  heightCm = Number(heightCm);
  weightKg = Number(weightKg);
  if(typeof name !== 'string' || typeof email !== 'string' || typeof bio !== 'string' || typeof goal !== 'string' || typeof fitnessLevel !== 'string') {
    throw new AppError(400, 'Unexpected data type');
  }
  console.log(name.trim().length)
  console.log(email.trim().length)
  console.log(bio.trim().length)
  console.log(goal.trim().length)
  console.log(fitnessLevel.trim().length)

  if(name.trim().length === 0 || email.trim().length === 0 || goal.trim().length === 0 || fitnessLevel.trim().length === 0) {
    throw new AppError(400, 'Empty data fields')
  }
  if(!Number.isInteger(heightCm) || heightCm < 0 || !Number.isInteger(weightKg) || weightKg < 0) {
    throw new AppError(400, 'Input must be a positive integer')
  }
  return {
    name: name.trim(),
    email: email.trim().toLowerCase(),
    bio: bio.trim(),
    heightCm, weightKg,
    goal: goal.trim(),
    fitnessLevel: fitnessLevel.trim()
  }
}

module.exports = {
  getRequestData,
  processImg,
  cleanAndValidateFields,
  fileServingFunctionality,
  sanitizeWorkoutLogs,
  pagination,
  sendNotification,
  validateUserProfileFields
};

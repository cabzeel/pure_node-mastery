const fs = require("fs");
const {
  status200,
} = require("../utils/responses");
const { processImg } = require("../utils/parser");
const path = require("path");
const { writeToDB } = require("../utils/db");
const { USERS_DB_FILE, USERS_DB, PUBLIC_DIR } = require("../utils/state");
const AppError = require("../middleware/AppError");

async function updateProfilePic({req, res, next, db}) {
  const {user} = req;
  const {users} = db
  const data = await processImg(req, res);
  user.picMetaData = data;
  await users.updateOne({_id: user._id}, {$set: {picMetaData: data}});
  return status200(res, () => {
    return JSON.stringify({
      success: true,
      message: "profile pic updated successfully",
      imagePath: user.picMetaData.filepath,
    });
  });
}

async function deleteProfilePic({req, res, next, db}) {
  const {user} = req;
  const {users} = db;
  const imgPath = user.picMetaData.filepath;
  const deletePath = path.join(PUBLIC_DIR, imgPath)
  fs.unlinkSync(deletePath);
  //set new filePath to the default
  const updatePath = "uploads/default.webp";
  //write changes to DB..
  await users.updateOne({_id: user._id}, {$set: {
    picMetaData: {
      filepath: updatePath
    }
  }})
  return status200(res, () => {
    return JSON.stringify({
      success: true,
      message: "profile pic removed successfully",
    });
  });
}
module.exports = { updateProfilePic, deleteProfilePic };

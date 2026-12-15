const { status200 } = require("../utils/responses");
const { processImg } = require("../utils/parser");
const { Delete } = require("../utils/cloudinary");

const DEFAULT_PROFILE_IMAGE_URL = process.env.DEFAULT_PROFILE_IMAGE_URL || "";
const DEFAULT_PROFILE_IMAGE_PUBLIC_ID = process.env.DEFAULT_PROFILE_IMAGE_PUBLIC_ID || "";

async function updateProfilePic({ req, res, db }) {
  const { user } = req;
  const { users } = db;
  const previousPublicId = user.picMetaData?.publicId;
  const data = await processImg(req, res);
  const picMetaData = {
    filepath: data.filepath,
    publicId: data.publicId,
    width: data.width,
    height: data.height,
    format: data.format,
  };

  await users.updateOne({ _id: user._id }, { $set: { picMetaData } });
  user.picMetaData = picMetaData;

  if (previousPublicId && previousPublicId !== DEFAULT_PROFILE_IMAGE_PUBLIC_ID) {
    await Delete(previousPublicId).catch((error) => {
      console.error("Unable to delete replaced Cloudinary profile image:", error);
    });
  }

  return status200(res, () => JSON.stringify({
    success: true,
    message: "profile pic updated successfully",
    imagePath: picMetaData.filepath,
  }));
}

async function deleteProfilePic({ req, res, db }) {
  const { user } = req;
  const { users } = db;
  const previousPublicId = user.picMetaData?.publicId;
  const picMetaData = {
    filepath: DEFAULT_PROFILE_IMAGE_URL,
    publicId: DEFAULT_PROFILE_IMAGE_PUBLIC_ID,
  };

  await users.updateOne({ _id: user._id }, { $set: { picMetaData } });
  user.picMetaData = picMetaData;

  if (previousPublicId && previousPublicId !== DEFAULT_PROFILE_IMAGE_PUBLIC_ID) {
    await Delete(previousPublicId).catch((error) => {
      console.error("Unable to delete Cloudinary profile image:", error);
    });
  }

  return status200(res, () => JSON.stringify({
    success: true,
    message: "profile pic removed successfully",
    imagePath: DEFAULT_PROFILE_IMAGE_URL,
  }));
}

module.exports = { updateProfilePic, deleteProfilePic };

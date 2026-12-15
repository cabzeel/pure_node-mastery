const cloudinary = require('../config/cloudinary');

const FOLDERS = {
  profilePic: 'zfa/profile-pictures',
  postPic: 'zfa/post-images',
  challengePic: 'zfa/challenge-images',
};

function Upload(buffer, type) {
  if (!Buffer.isBuffer(buffer)) {
    return Promise.reject(new TypeError('Cloudinary Upload expects an image Buffer'));
  }

  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: FOLDERS[type] || 'zfa/misc',
        resource_type: 'image',
        overwrite: false,
        unique_filename: true,
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      },
    );
    uploadStream.end(buffer);
  });
}

async function Delete(publicId) {
  if (!publicId) return null;
  return cloudinary.uploader.destroy(publicId, { resource_type: 'image', invalidate: true });
}

module.exports = { Upload, Delete };

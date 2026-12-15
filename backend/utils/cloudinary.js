const cloudinary = require('../config/cloudinary');

async function Upload(img, type) {
  const result = await cloudinary.uploader.upload(img, {
    folder: type === 'profilePic' ? 'zfa-profilePics' :
      type === 'postPic' ? 'zfa-postPics' :
      type === 'challengePic' ? 'zfa-challengePics' :
      'temp',
    resource_type: 'image'
  });

  return result;
}

module.exports = { Upload };

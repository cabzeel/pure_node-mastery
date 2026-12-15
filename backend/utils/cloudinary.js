require('dotenv').config()
console.log(process.env.CLOUDINARY_CLOUD_NAME)
const cloudinary = require('../config/cloudinary')
async function Upload(img, type) {
  try {
    const result = await cloudinary.uploader.upload(img, {
        folder: type === 'profilePic' ? 'zfa-profilePics' : 
            type === 'postPic' ? 'zfa-postPics':
            type === 'challengePic' ? 'zfa-challengePics':
            "temp",
        resource_type: 'image'
    })
    return result
  } catch (error) {
    // console.error(error.message);
    throw error
  }
}

async function test() {
    try {
        const result = await Upload('../public/uploads/profPic/ZFA-profile-1796667039477.webp')
        console.log(result);
    } catch (error) {
        console.error(error)
    }
}

test()
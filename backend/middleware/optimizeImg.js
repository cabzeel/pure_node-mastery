const sharp = require('sharp');
const path = require('path');
const fs = require('fs/promises');
const { Upload } = require('../utils/cloudinary');

const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.heic', '.heif', '.avif'];

async function optimizeImg(img, picType = 'profilePic') {
  if (!img) throw new Error('No image file was received');

  try {
    const ext = path.extname(img).toLowerCase();
    if (!imageExtensions.includes(ext)) {
      throw new Error(`${ext || 'Unknown format'} is not a supported image type`);
    }

    const source = await fs.readFile(img);
    const signature = source.subarray(0, 12);
    const valid =
      signature.subarray(0, 3).toString('hex').startsWith('ffd8ff') ||
      signature.subarray(0, 4).toString('hex') === '89504e47' ||
      signature.subarray(0, 4).toString('ascii') === 'GIF8' ||
      signature.subarray(0, 4).toString('ascii') === 'RIFF' ||
      signature.subarray(4, 8).toString('ascii') === 'ftyp';

    if (!valid) throw new Error('Invalid image signature');

    let image = sharp(source, { failOn: 'error' }).rotate();
    if (picType === 'profilePic') {
      image = image.resize(400, 400, { fit: 'cover', position: 'attention' });
    } else if (picType !== 'postPic') {
      throw new Error('Unrecognized image type');
    }

    const optimizedBuffer = await image.webp({ quality: 85 }).toBuffer();
    const uploaded = await Upload(optimizedBuffer, picType);

    return {
      filepath: uploaded.secure_url,
      publicId: uploaded.public_id,
      width: uploaded.width,
      height: uploaded.height,
      format: uploaded.format,
      bytes: uploaded.bytes,
    };
  } finally {
    await fs.unlink(img).catch(() => {});
  }
}

module.exports = optimizeImg;

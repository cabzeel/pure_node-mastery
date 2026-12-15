require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const fs = require('fs');
const path = require('path');
const cloudinary = require('../config/cloudinary');

const assets = [
  {
    key: 'defaultProfileImage',
    file: path.join(__dirname, '..', 'public', 'uploads', 'default.webp'),
    folder: 'zfa/defaults',
    publicId: 'zfa/defaults/default-profile',
  },
  {
    key: 'logo',
    file: path.join(__dirname, '..', '..', 'frontend', 'public', 'zfa-mark.png'),
    folder: 'zfa/brand',
    publicId: 'zfa/brand/zfa-mark',
  },
];

async function uploadAsset(asset) {
  if (!fs.existsSync(asset.file)) {
    throw new Error(`Missing asset: ${asset.file}`);
  }

  const result = await cloudinary.uploader.upload(asset.file, {
    folder: asset.folder,
    public_id: asset.publicId.split('/').pop(),
    overwrite: true,
    invalidate: true,
    resource_type: 'image',
  });

  return {
    key: asset.key,
    url: result.secure_url,
    publicId: result.public_id,
    format: result.format,
    width: result.width,
    height: result.height,
  };
}

async function main() {
  const uploaded = [];
  for (const asset of assets) uploaded.push(await uploadAsset(asset));

  console.log('\nUpload complete. Add these values to your Vercel environment variables:\n');
  for (const asset of uploaded) {
    if (asset.key === 'defaultProfileImage') {
      console.log(`DEFAULT_PROFILE_IMAGE_URL=${asset.url}`);
      console.log(`DEFAULT_PROFILE_IMAGE_PUBLIC_ID=${asset.publicId}`);
    } else {
      console.log(`VITE_ZFA_LOGO_URL=${asset.url}`);
    }
  }
  console.log('\nAsset details:');
  console.log(JSON.stringify(uploaded, null, 2));
}

main().catch((error) => {
  console.error('Static asset upload failed:', error.message);
  process.exitCode = 1;
});

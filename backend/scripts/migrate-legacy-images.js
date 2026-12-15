require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const fs = require('fs');
const path = require('path');
const { MongoClient } = require('mongodb');
const cloudinary = require('../config/cloudinary');

const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const APPLY = process.argv.includes('--apply');

function localFileFromStoredPath(storedPath) {
  if (!storedPath || /^(https?:|data:|blob:)/i.test(storedPath)) return null;
  let normalized = String(storedPath);
  while (normalized.startsWith('/')) normalized = normalized.slice(1);
  const fullPath = path.resolve(PUBLIC_DIR, normalized);
  if (!fullPath.startsWith(PUBLIC_DIR + path.sep)) return null;
  return fs.existsSync(fullPath) ? fullPath : null;
}

async function migrateCollection(collection, field, idField, folder) {
  const cursor = collection.find({ [field]: { $type: 'string', $not: /^https?:/i } });
  let migrated = 0;
  let skipped = 0;
  for await (const record of cursor) {
    const oldPath = field.includes('.') ? field.split('.').reduce((value, key) => value?.[key], record) : record[field];
    let normalizedOldPath = String(oldPath || '');
    while (normalizedOldPath.startsWith('/')) normalizedOldPath = normalizedOldPath.slice(1);
    if (normalizedOldPath === 'uploads/default.webp' && process.env.DEFAULT_PROFILE_IMAGE_URL) {
      if (APPLY) {
        await collection.updateOne({ _id: record._id }, { $set: { [field]: process.env.DEFAULT_PROFILE_IMAGE_URL, [idField]: process.env.DEFAULT_PROFILE_IMAGE_PUBLIC_ID || '' } });
      }
      console.log((APPLY ? 'UPDATED' : 'WOULD UPDATE') + ' default image for ' + record._id);
      migrated++;
      continue;
    }
    const localFile = localFileFromStoredPath(oldPath);
    if (!localFile) { console.log('SKIP missing local file: ' + oldPath + ' (record ' + record._id + ')'); skipped++; continue; }
    if (!APPLY) { console.log('WOULD UPLOAD ' + localFile + ' (record ' + record._id + ')'); migrated++; continue; }
    const uploaded = await cloudinary.uploader.upload(localFile, { folder, resource_type: 'image' });
    const update = field.includes('.') ? { $set: { [field]: uploaded.secure_url, [field.slice(0, field.lastIndexOf('.')) + '.publicId']: uploaded.public_id } } : { $set: { [field]: uploaded.secure_url, [idField]: uploaded.public_id } };
    await collection.updateOne({ _id: record._id }, update);
    console.log('MIGRATED ' + oldPath + ' -> ' + uploaded.secure_url);
    migrated++;
  }
  return { migrated, skipped };
}

async function main() {
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is required');
  const client = new MongoClient(process.env.MONGO_URI);
  await client.connect();
  try {
    const db = client.db('zfa');
    console.log(APPLY ? 'APPLY MODE: records will be updated.' : 'DRY RUN: no database or Cloudinary changes will be made.');
    const users = await migrateCollection(db.collection('users'), 'picMetaData.filepath', 'picMetaData.publicId', 'zfa/profile-pictures');
    const posts = await migrateCollection(db.collection('posts'), 'imagePath', 'imagePublicId', 'zfa/post-images');
    console.log('\\nSummary:', JSON.stringify({ users, posts }, null, 2));
    if (!APPLY) console.log('\\nRun again with --apply to perform the migration.');
  } finally { await client.close(); }
}

main().catch((error) => { console.error('Legacy image migration failed:', error); process.exitCode = 1; });
# ZFA Cloudinary Migration Notes

**Repository:** `cabzeel/pure_node-mastery`  
**Branch:** `main`  
**Purpose:** make profile photos, post images, the default avatar, and the ZFA mark work independently of Vercel's ephemeral/read-only deployment filesystem.

## 1. What changed

### Upload lifecycle

1. The custom multipart parser receives the request and writes the temporary upload to the operating system temp directory (`/tmp/zfa-uploads` on Vercel).
2. The parser enforces the existing 1 MB request limit and the existing extension allowlist.
3. `optimizeImg` reads the temporary file, checks its image signature, normalizes orientation with Sharp, converts it to WebP at quality 85, and resizes profile photos to 400 × 400.
4. The optimized buffer is sent to Cloudinary using `uploader.upload_stream`. The original temporary file is deleted in a `finally` block whether processing succeeds or fails.
5. MongoDB stores the secure Cloudinary URL and the Cloudinary public ID. The URL continues to be returned through the existing `imagePath` / `picMetaData.filepath` fields, so the frontend's existing `assetUrl()` function can render it without a response-shape rewrite.

Temporary files are **not** uploaded to Cloudinary. Only the optimized image buffer is uploaded.

## 2. Files changed

| File | Change |
|---|---|
| `backend/middleware/multipart_processor.js` | Writes temporary multipart files under `os.tmpdir()/zfa-uploads`, creates the directory when needed, and adds request-size / incomplete-payload cleanup handling. |
| `backend/middleware/optimizeImg.js` | Replaces permanent local writes with Sharp-to-buffer processing followed by a Cloudinary upload. Returns URL, public ID, dimensions, format, and byte size. Removes the temp file in all outcomes. |
| `backend/utils/cloudinary.js` | Adds buffer-based `Upload()` using Cloudinary upload streams and `Delete()` for removing assets by public ID. Separates profile, post, and challenge folders. |
| `backend/utils/parser.js` | Makes profile-image processing pass the Cloudinary URL and metadata through to the controller. |
| `backend/utils/postHandlers.js` | No code change was needed; its existing edit helper already returns the image-processing result to the controller. |
| `backend/controllers/postsController.js` | Stores post image URL in `imagePath` and Cloudinary ID in `imagePublicId`. Replacing an image updates MongoDB before deleting the old Cloudinary asset. Deleting a post also attempts to delete its Cloudinary image. |
| `backend/controllers/profilePicController.js` | Stores profile image URL and `publicId` in `picMetaData`. Replacing/removing a photo updates MongoDB first, then deletes the previous Cloudinary image. The shared default avatar is explicitly protected from deletion. Removing a photo resets to configured default image values. |
| `backend/controllers/authController.js` | New accounts use configured default Cloudinary avatar values. Signup and login responses now include `imageUrl`. |
| `backend/controllers/usersController.js` | User endpoint falls back to the configured default avatar if profile metadata is absent. |
| `frontend/src/components/ui.jsx` | Logo path no longer points to the obsolete `/app/zfa-mark.png`. It uses `VITE_ZFA_LOGO_URL` when configured and otherwise falls back to `/zfa-mark.png`. |
| `backend/scripts/upload-static-assets.js` | Adds an authenticated local script to upload the exact default avatar and logo assets to Cloudinary and print their URLs/public IDs. |
| `backend/scripts/migrate-legacy-images.js` | Adds a dry-run-first script to migrate existing local image references in MongoDB to Cloudinary. |
| `backend/package.json` | Adds `cloudinary:assets` and `cloudinary:migrate` commands. No new dependency was added. |

## 3. Cloudinary asset destinations

The static asset uploader targets:

- Default avatar: folder `zfa/defaults`, public ID `zfa/defaults/default-profile`.
- ZFA mark: folder `zfa/brand`, public ID `zfa/brand/zfa-mark`.

User-uploaded images target:

- Profile photos: `zfa/profile-pictures`.
- Post images: `zfa/post-images`.
- Challenge images: `zfa/challenge-images`.

The two static assets have **not yet been confirmed uploaded**. The repository connector cannot read your local `.env` credentials or authenticate an upload into your Cloudinary account. Run the script locally to perform the uploads with your existing backend credentials.

## 4. Upload the default avatar and logo

Make sure these exact source files exist in your local working copy:

- `backend/public/uploads/default.webp`
- `frontend/public/zfa-mark.png`

The default avatar was present in the previously supplied backend archive, but is not currently tracked in the GitHub backend public directory. If it is absent from your local working tree, restore that exact file from your project backup before running the command.

From a terminal:

```bash
cd backend
npm run cloudinary:assets
```

The script loads `backend/.env` and prints three values. Copy them into the correct Vercel project settings:

### Backend Vercel project

- `DEFAULT_PROFILE_IMAGE_URL`
- `DEFAULT_PROFILE_IMAGE_PUBLIC_ID`
- Existing `CLOUDINARY_CLOUD_NAME`
- Existing `CLOUDINARY_API_KEY`
- Existing `CLOUDINARY_API_SECRET`

### Frontend Vercel project

- `VITE_ZFA_LOGO_URL`

Redeploy both projects after setting environment variables. Vite variables are embedded at build time, so changing `VITE_ZFA_LOGO_URL` requires a frontend rebuild.

## 5. Migrate existing MongoDB image references

New uploads use Cloudinary immediately after deployment. Existing records may still contain local paths such as `uploads/profPic/...` or `/uploads/posts/...`. Those paths are not durable on Vercel and need migration if their local source files still exist.

The migration script defaults to **dry-run mode**:

```bash
cd backend
npm run cloudinary:migrate
```

Review the output. It reports which files it can find locally and which are missing. It makes no Cloudinary uploads or database changes in dry-run mode.

When the dry run is correct and you have a database backup, apply it:

```bash
npm run cloudinary:migrate -- --apply
```

The script connects to the `zfa` database using `MONGO_URI`, uploads files it can locate under `backend/public`, and then updates the matching MongoDB image URL and public ID. It does not delete the local source files.

**Important:** records whose original local files are missing cannot be recovered by this script. They will be reported as skipped. Do not run apply mode until you have checked that the local upload folders contain the source images you want to preserve.

## 6. Required environment variables

Backend:

- `MONGO_URI`
- `CLOUDINARY_CLOUD_NAME`
- `CLOUDINARY_API_KEY`
- `CLOUDINARY_API_SECRET`
- `DEFAULT_PROFILE_IMAGE_URL`
- `DEFAULT_PROFILE_IMAGE_PUBLIC_ID`
- `FRONTEND_URL` or `FRONTEND_URLS` for the existing Vercel CORS handler

Frontend:

- `VITE_API_BASE_URL=https://YOUR-BACKEND-VERCEL-DOMAIN/api`
- `VITE_ZFA_LOGO_URL`

Never commit the real `.env` file or paste Cloudinary secrets into chat.

## 7. Compatibility and data model

New post records add:

- `imagePath`: Cloudinary secure URL (existing field retained).
- `imagePublicId`: Cloudinary public ID (new field).

New profile metadata contains:

- `picMetaData.filepath`: Cloudinary secure URL (existing field retained).
- `picMetaData.publicId`: Cloudinary public ID (new field).
- Optional dimensions and format metadata are returned by processing; the controller stores dimensions and format.

The frontend already accepts absolute HTTP(S) image URLs in `assetUrl()`. Post and profile API response fields therefore remain compatible.

Old records without a Cloudinary public ID can still display if their `imagePath` / `filepath` has already been migrated to a URL. The delete operation only removes a Cloudinary asset when a public ID is present.

## 8. Operational notes and verification still required

I pushed the source changes to `main`, but this does not mean the Cloudinary static assets have been uploaded or that Vercel has deployed successfully.

After the scripts and Vercel environment variables are configured, smoke-test:

1. Sign up and confirm the default avatar loads.
2. Log in and confirm the stored profile photo loads.
3. Upload a profile picture; verify the returned URL is a Cloudinary HTTPS URL.
4. Replace the profile picture; verify the new one loads and the old Cloudinary asset is removed.
5. Remove the profile picture; verify the default avatar loads.
6. Create a post with an image; verify the image loads after a page refresh.
7. Edit a post with a replacement image; verify the replacement persists and the previous Cloudinary asset is removed.
8. Delete a post; verify its Cloudinary image is removed.
9. Test the same flows on the deployed Vercel domains, not only local development.

The scripts use your local `.env` file. The deployed backend must separately receive the matching environment variables in Vercel.

## 9. Scope boundaries

This migration changes image storage and image URL handling. It does not intentionally change authentication rules, post/comment semantics, workout behavior, or the MongoDB collection layout. The only added database fields are Cloudinary public IDs and image metadata.

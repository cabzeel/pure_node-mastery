const { POSTS_DB, POSTS_DB_FILE } = require("./state");
const AppError = require("../middleware/AppError");
const multipartStreamParser = require("../middleware/multipart_processor");
const { cleanAndValidateFields } = require("./parser");
const optimizeImg = require("../middleware/optimizeImg");
const { writeToDB } = require("./db");
const { status200 } = require("./responses");
const Notification = require("../middleware/Notification");
const { ObjectId } = require("mongodb");

async function verifyPostAuthor(req, db) {
    const {params, user} = req;
    //verify post existence
    const post = await db.posts.findOne({_id: new ObjectId(params.id)});
    if(!post) {
        throw new AppError(404, 'Resource not found');
    }
    //verify link between loggedIn user and post
    const isAuthor = post.author.equals(user._id);
    if(!isAuthor) {
        throw new AppError(403, 'Forbiden, this user cannot perform this operation');
    }
    return post
}

async function processMultipartData(req, res) {
    const parser = new multipartStreamParser(req, res);
    const {filepath, fields} = await parser.startParsing();
    const result = await cleanAndValidateFields(fields);
    let imagePath;
    if(!filepath) {
        imagePath = '';
        return {result, imagePath}
    } 
    imagePath = await optimizeImg(filepath, 'postPic');

    return {result, imagePath};
}

async function extractPostAndComments({req, db, next}) {
    const {params} = req;
    const {postId, commentId, replyId} = params;
    const {posts, comments} = db;
    const post = await posts.findOne({_id: new ObjectId(postId)});
    if(!post) {
        throw new AppError(404, 'Resource not found');
    }

    const comment = await comments.findOne({_id: new ObjectId(commentId)});
    if(!comment) {
        throw new AppError(404, 'Resource not found')
    }
    console.log(post)
    req.post = post;
    req.postId = postId;
    req.commentId = commentId;
    req.comment = comment;
    next();
}

function handleLike(target, targetId) {
    const index = target.hasLiked.findIndex(id => id.equals(targetId));
    if(index !== -1) {
        target.hasLiked.splice(index, 1);
        target.likesCount = target.hasLiked.length;
        return 'unlike';
    }
    target.hasLiked.push(targetId);
    target.likesCount = target.hasLiked.length; 
    return 'like';
}

module.exports = { verifyPostAuthor, processMultipartData, extractPostAndComments, handleLike }
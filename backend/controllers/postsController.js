const { unlinkSync, existsSync } = require("fs");
const AppError = require("../middleware/AppError");
const multipartStreamParser = require("../middleware/multipart_processor");
const optimizeImg = require("../middleware/optimizeImg");
const { writeToDB } = require("../utils/db");
const {
  cleanAndValidateFields,
  getRequestData,
  sendNotification,
} = require("../utils/parser");
const { status200 } = require("../utils/responses");
const {
  verifyPostAuthor,
  processMultipartData,
  handleLike,
} = require("../utils/postHandlers");
const Notification = require("../middleware/Notification");
const { ObjectId } = require("mongodb");

async function createPost({ req, res, next, db }) {
  const { user } = req;
  const { posts, notifications, users } = db;
  if (!user) {
    throw new AppError(401, "Must be loggedIn to create user");
  }
  const parser = new multipartStreamParser(req, res);
  const { filepath, fields } = await parser.startParsing();

  const result = await cleanAndValidateFields(fields);
  const { title, body, category, allowComments, tags } = result;
  const uploadedImage = await optimizeImg(filepath, "postPic");
  const author = user._id;
  const post = {
    title,
    body,
    category,
    allowComments,
    tags,
    author: author,
    imagePath: uploadedImage.filepath,
    imagePublicId: uploadedImage.publicId,
    likesCount: 0,
    commentCount: 0,
    hasLiked: [],
    createdAt: Date.now(),
  };
  await posts.insertOne(post);
  const notification = new Notification({
    message: `yout post "${post.title}" has been created successfully`,
    type: "post_creation",
    actorId: user._id,
    resourceId: post._id,
    recipientId: user._id,
  });
  await notifications.insertOne(notification);
  return status200(res, () => {
    return JSON.stringify({
      success: true,
      message: "Post created successfully",
    });
  });
}

async function getPosts({ req, res, db }) {
  const { user } = req;
  const posts = await db.posts.aggregate([
    {
      $lookup: {
        from: 'users',
        localField: 'author',
        foreignField: '_id',
        as: 'authorInfo'
      }
    }, {
      $unwind: '$authorInfo'
    },
    {
      $addFields: {
        author: {
          id: "$authorInfo._id",
          name: "$authorInfo.name",
          imageUrl: "$authorInfo.picMetaData.filepath"
        },
      }
    },
    {
      $unset: 'authorInfo'
    }
  ]).toArray();
  let returnedPosts = [];
  for (const post of posts) {
    const publicPost = {
      title: post.title,
      body: post.body,
      category: post.category,
      imagePath: post.imagePath,
      tags: post.tags,
      id: post._id,
      author: post.author,
      likesCount: post.hasLiked.length,
      commentCount: post.commentCount,
      createdAt: post.createdAt,
      likedByMe: post.hasLiked.includes(user._id) ? true : false,
    };
    returnedPosts.push(publicPost);
  }
  return status200(res, () => {
    return JSON.stringify({
      success: true,
      data: returnedPosts,
    });
  });
}

async function getSinglePost({ req, res, next, db }) {
  const { user, params } = req;
  const { posts , comments} = db;
  const post = await posts.findOne({ _id: new ObjectId(params.id) });
  const commentArr = await posts.find({postId: post._id}).toArray();
  if (!post) {
    throw new AppError(404, "Post not found..");
  }
  return status200(res, () => {
    return JSON.stringify({
      success: true,
      data: {
        title: post.title,
        id: post._id,
        category: post.category,
        body: post.body,
        tags: post.tags,
        author: post.author,
        allowComments: post.allowComments,
        imagePath: post.imagePath,
        likedByMe : post.hasLiked.some(id => id.equals(user._id)),
        commentCount: post.commentCount,
        likesCount: post.hasLiked.length,
        comments: commentArr
      },
    });
  });
}

async function editPost({ req, res, next, db }) {
  const post = await verifyPostAuthor(req, db);
  const { posts } = db;
  const { result, imagePath } = await processMultipartData(req, res);
  Object.assign(post, result);
  const oldImagePublicId = post.imagePublicId;
  const hasNewImage = Boolean(imagePath);
  const nextImagePath = hasNewImage ? imagePath.filepath : post.imagePath;
  const nextImagePublicId = hasNewImage ? imagePath.publicId : post.imagePublicId;

  await posts.updateOne(
    { _id: post._id },
    {
      $set: {
        title: post.title,
        body: post.body,
        category: post.category,
        tags: post.tags,
        allowComments: post.allowComments,
        imagePath: nextImagePath,
        ...(hasNewImage ? { imagePublicId: nextImagePublicId } : {}),
      },
    },
  );
  post.imagePath = nextImagePath;
  post.imagePublicId = nextImagePublicId;
  if (hasNewImage && oldImagePublicId) {
    await require("../utils/cloudinary").Delete(oldImagePublicId).catch((error) => {
      console.error("Unable to delete replaced Cloudinary post image:", error);
    });
  }

  return status200(res, () =>
    JSON.stringify({
      success: true,
      post: {
        title: post.title,
        body: post.body,
        category: post.category,
        tags: post.tags,
        imagePath: post.imagePath,
        allowComments: post.allowComments,
      },
    }),
  );
}

async function deletePost({ req, res, db }) {
  const { params, user} = req;
  const { posts, comments, notifications } = db;
  
  const post = await posts.findOne({_id: new ObjectId(params.id)})
  if(!post) {
    throw new AppError(404, 'Resource not found');
  }
  if(!user._id.equals(post.author)) {
    throw new AppError(403, 'Forbidden, this user canot perform this action')
  }
  await comments.deleteMany({postId: post._id})
  await notifications.deleteMany({resourceId: post._id});
  await posts.deleteOne({ _id: post._id });
  if (post.imagePublicId) {
    await require("../utils/cloudinary").Delete(post.imagePublicId).catch((error) => {
      console.error("Unable to delete Cloudinary post image:", error);
    });
  }
  
  return status200(res, () => {
    return JSON.stringify({
      success: true,
      message: "Post deleted successfully",
    });
  });
}

async function likePost({ req, res, db }) {
  const { user, params } = req;
  const { posts, notifications } = db;
  const post = await posts.findOne({ _id: new ObjectId(params.id) });
  if (!post) {
    throw new AppError(404, "resource not found");
  }
  if (!post.hasLiked) {
    post.hasLiked = [];
  }
  const result = handleLike(post, user._id);
  if (result === "like" && !user._id.equals(post.author)) {
    const notification = sendNotification({
      message: `${user.name} Just liked your post`,
      type: "like",
      actorId: user._id,
      resourceId: post._id,
      recipientId: post.author,
    });
    await notifications.insertOne(notification);
  }
  await posts.updateOne(
    { _id: post._id },
    {
      $set: {
        hasLiked: post.hasLiked,
        likesCount: post.hasLiked.length,
      },
    },
  );
  return status200(res, () => {
    return JSON.stringify({ success: true, likesCount: post.likesCount });
  });
}

//Comments...create comment, edit comment, delete comment, fetch all comments
//create comment
async function createComment({ req, res, db }) {
  const { user, params } = req;
  const { posts, comments, notifications } = db;
  const post = await posts.findOne({ _id: new ObjectId(params.id) });
  if (!post) {
    throw new AppError(404, "Resource not found");
  }
  //get request data..
  const data = await getRequestData(req, res);
  const parsedData = JSON.parse(data);
  const createdAt = new Date();
  const comment = {
    text: parsedData.text.trim(),
    createdAt,
    author: user._id,
    hasLiked: [],
    likesCount: 0,
    parentCommentId: null,
    postId: post._id,
  };
  await comments.insertOne(comment);
  if (!user._id.equals(post.author)) {
    const notification = sendNotification({
      message: `${user.name} Commented on your post`,
      type: "comment",
      actorId: user._id,
      resourceId: comment._id,
      recipientId: post.author,
    });
    await notifications.insertOne(notification);
  }
  await posts.updateOne(
    { _id: new ObjectId(post._id) },
    {
      $inc: {
        commentCount: 1,
      },
    },
  );
  return status200(res, () => {
    return JSON.stringify({
      success: true,
      message: "comment created successfully",
    });
  });
}

async function getComments({ req, res, db }) {
  const { params } = req;
  const { posts } = db;
  if(!ObjectId.isValid(params.id)) {
    throw new AppError(404, 'Invalid identifier')
  }
  const post = await posts.findOne({ _id: new ObjectId(params.id) });
  if (!post) {
    throw new AppError(404, "Resource not found");
  }
  const comments = await db.comments.aggregate([
    {
      $match: {postId: post._id}
    },
    {
      $sort: {createdAt: -1}
    },
    {
      $lookup: {
        from: 'users',
        localField: 'author',
        foreignField: '_id',
        as: 'authorInfo'
      }
    }, 
    {
      $unwind: '$authorInfo'
    },
    {
      $addFields: {
        author: {
          id: "$authorInfo._id",
          name: "$authorInfo.name",
          imageUrl: "$authorInfo.picMetaData.filepath"
        },
        id: '$_id'
      }
    },
    {
      $unset: ['authorInfo', '_id']
    }
  ]).toArray();

  return status200(res, () => {
    return JSON.stringify({
      success: true,
      comments: comments,
    });
  });
}

async function getSingleComment({ req, res }) {
  const { comment } = req;
  return status200(res, () => {
    return JSON.stringify({
      success: true,
      comment: comment,
    });
  });
}

async function editComment({ req, res, db }) {
  const { comment } = req;
  const data = await getRequestData(req, res);
  const { text } = JSON.parse(data);

  comment.text = text.trim();
  await db.comments.updateOne(
    { _id: comment._id },
    {
      $set: {
        text: comment.text,
      },
    },
  );
  const { _id, ...rest } = comment;
  const frontCom = { id: _id, ...rest };
  return status200(res, () => {
    return JSON.stringify({
      success: true,
      comment: frontCom,
    });
  });
}

async function deleteComment({ req, res, db }) {
  const { post, commentId, user, comment } = req;
  if (!user._id.equals(post.author) && !user._id.equals(comment.author)) {
    throw new AppError(403, "Forbiden access to resource");
  }
  const replyResult = await db.comments.deleteMany({ parentCommentId: comment._id });
  
  const commentResult = await db.comments.deleteOne({ _id: comment._id });
  await db.posts.updateOne({_id: post._id}, {
    $inc: {
        commentCount: -(replyResult.deletedCount + commentResult.deletedCount)
    }
  })
  return status200(res, () => {
    return JSON.stringify({
      success: true,
      message: "comment deleted successfully",
    });
  });
}

async function likeComment({ req, res, db }) {
  const { user, comment } = req;
  const result = handleLike(comment, user._id);
  if (result === "like" && !comment.author.equals(user._id)) {
    const notification = sendNotification({
      message: `${user.name} Just liked your comment`,
      type: "like",
      actorId: user._id,
      resourceId: comment._id,
      recipientId: comment.author,
    });
    await db.notifications.insertOne(notification);
  }
  await db.comments.updateOne(
    { _id: comment._id },
    {
      $set: {
        hasLiked: comment.hasLiked,
        likesCount: comment.hasLiked.length,
      },
    },
  );
  return status200(res, () => {
    return JSON.stringify({ success: true, likesCount: comment.likesCount });
  });
}

async function createReply({ req, res, db }) {
  const { post, comment, user } = req;
  const data = await getRequestData(req, res);
  const { text } = JSON.parse(data);

  const reply = {
    text: text.trim(),
    author: user._id,
    createdAt: new Date(),
    hasLiked: [],
    likesCount: 0,
    parentCommentId: comment._id,
    postId: post._id
  };
  await db.comments.insertOne(reply);

  if (!comment.author.equals(user._id)) {
    const { notification } = sendNotification({
      message: `${user.name} replied to your comment`,
      type: "reply",
      actorId: user.id,
      resourceId: reply._id,
      recipientId: comment.author,
    });
    await db.notifications.insertOne(notification);
  }

  await db.posts.updateOne(
    { _id: new ObjectId(post._id) },
    {
      $inc: {
        commentCount: 1,
      },
    },
  );
  return status200(res, () => {
    return JSON.stringify({
      success: true,
      message: "reply Created successfully",
    });
  });
}

async function getReplies({req, res, db}) {
  const { comment } = req;
  const replies = await db.comments.aggregate([
    {
      $match: {parentCommentId: new ObjectId(comment._id)}
    },
    {
      $addFields: {
        id: '$_id'
      }
    },
    {
      $unset: '_id'
    }
  ]).toArray();
  return status200(res, () => {
    return JSON.stringify({ success: true, data: replies });
  });
}
async function editReply({req, res, db}) {
  const { params } = req;
  const { replyId } = params;
  const reply = await db.comments.findOne({_id: new ObjectId(replyId)});
  if (!reply) {
    throw new AppError(404, "Resource not found...in reply");
  }
  const data = await getRequestData(req, res);
  const { text } = JSON.parse(data);
  reply.text = text.trim();
  await db.comments.updateOne({_id: new ObjectId(reply._id)}, {
    $set: {
        text: reply.text
    }
  })
  return status200(res, () => {
    return JSON.stringify({
      success: true,
      message: "reply edited successfully",
    });
  });
}

async function getSingleReply({req, res, db}) {
  const { params } = req;
  const {replyId} = params
  const reply = await db.comments.findOne({_id: new ObjectId(replyId)});
  if (!reply) {
    throw new AppError(404, "Resource not found");
  }
  return status200(res, () => {
    return JSON.stringify({ success: true, reply });
  });
}

async function deleteReply({req, res, db}) {
  const { params, user, post} = req;
  const { replyId } = params;
  const reply = db.comments.findOne({_id: new ObjectId(replyId)});

  if(!user._id.equals(reply.author) && !user._id.equals(post.author)) {
    throw new AppError(403, 'Forbiden, this user cannot perform this action');
  }
  await db.comments.deleteOne({_id: reply._id});
  await db.posts.updateOne({_id: post._id}, {
    $inc: {
        commentCount: -1
    }
  })
  return status200(res, () => {
    return JSON.stringify({
      success: true,
      message: "Reply deleted successfully",
    });
  });
}
async function likeReply({req, res, db}) {
  const { user, params } = req;
  const { replyId } = params;
  const reply = await db.comments.findOne({_id: new ObjectId(replyId)});

  if (!reply) {
    throw new AppError(404, "Resource not found...like");
  }
  const result = handleLike(reply, user._id);
  if (result === "like" && !reply.author.equals(user.id)) {
    const notification = sendNotification({
      message: `${user.name} Just liked your comment`,
      type: "like",
      actorId: user._id,
      resourceId: reply._id,
      recipientId: reply.author,
    });
    await db.notifications.insertOne(notification);
  }
  await db.comments.updateOne({_id: reply._id}, {
    $set: {
        hasLiked: reply.hasLiked,
        likesCount: reply.hasLiked.length
    }
  });
  return status200(res, () => {
    return JSON.stringify({ success: true, likesCount: reply.likesCount });
  });
}

module.exports = {
  createPost,
  getPosts,
  editPost,
  getSinglePost,
  deletePost,
  likePost,
  createComment,
  getComments,
  getSingleComment,
  deleteComment,
  editComment,
  likeComment,
  createReply,
  getReplies,
  editReply,
  getSingleReply,
  deleteReply,
  likeReply,
};

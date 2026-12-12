async function CommentModel(db) {
  const existing = await db.listCollections({ name: "comments" }).hasNext();

  if (!existing) {
    const comments = await db.createCollection("comments", {
      validator: {
        $jsonSchema: {
          bsonType: "object",
          required: [
            'parentCommentId',
            "text",
            "createdAt",
            "author",
            "hasLiked",
            "likesCount",
            "postId",
          ],
          properties: {
            parentCommentId: {
                bsonType: ['null', 'objectId']
            },
            text: { bsonType: "string" },
            createdAt: { bsonType: "date" },
            author: { bsonType: "objectId" },
            hasLiked: {
              bsonType: "array",
              items: {
                bsonType: "objectId",
              },
            },
            postId: {
              bsonType: "objectId",
            },
            likesCount: {
                bsonType: 'number'
            }
          },
        },
      },
    });
    return comments;
  }
  return db.collection("comments");
}

module.exports = CommentModel
async function CommentModel(db) {
  const existing = await db.listCollections({ name: "comments" }).hasNext();

  if (!existing) {
    const comments = await db.createCollection("comments", {
      validator: {
        $jsonSchema: {
          bsonType: "object",
          required: [
            "id",
            'parentCommentId',
            "text",
            "createdAt",
            "authorId",
            "hasLiked",
            "likesCount",
            "postId",
          ],
          properties: {
            id: { bsonType: "string" },
            parentCommentId: {
                bsonType: ['null', 'objectId']
            },
            text: { bsonType: "string" },
            createdAt: { bsonType: "number" },
            authorId: { bsonType: "objectId" },
            hasLiked: {
              bsonType: "array",
              items: {
                bsonType: "string",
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
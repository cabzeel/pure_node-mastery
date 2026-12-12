async function PostModel(db) {
  const existing = db.listCollections({ name: "posts" }).hasNext();

  if (!existing) {
    const posts = await db.createCollection("posts", {
      validator: {
        $jsonSchema: {
          bsonType: "object",
          required: [
            "title",
            "body",
            "category",
            "allowComments",
            "tags",
            "author",
            "imagePath",
            "likesCount",
            "commentCount",
            "hasLiked",
            "createdAt",
          ],
          properties: {
            title: {
              bsonType: "string",
            },
            body: {
              bsonType: "string",
            },
            category: {
              bsonType: "string",
            },
            allowComments: {
              bsonType: "bool",
            },
            tags: {
              bsonType: "array",
              items: {
                bsonType: "string",
              },
            },
            author: {
              bsonType: "objectId",
              
            },
            imagePath: {
              bsonType: "string",
            },
            likesCount: {
              bsonType: "number",
            },
            commentCount: {
              bsonType: "number",
            },
            
            hasLiked: {
              bsonType: "array",
              items: {
                bsonType: 'string'
              }
            },
            createdAt: {
              bsonType: "number",
            },
          },
        },
      },
    });
    return posts
  }
  return db.collection('posts');
}

module.exports = PostModel;
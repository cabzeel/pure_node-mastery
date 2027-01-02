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
                bsonType: 'objectId'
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
  const collectionInfo = (await db.listCollections(
  { name: "posts" },
  { nameOnly: false }
).toArray())[0];

const validator = collectionInfo.options.validator;

if (validator?.$jsonSchema?.properties?.hasLiked) {
  validator.$jsonSchema.properties.hasLiked.items.bsonType = "objectId";

  await db.command({
    collMod: "posts",
    validator
  });
}

return db.collection("posts");
}

module.exports = PostModel;
async function UserModel(db) {
  const existing = await db.listCollections({ name: "users" }).hasNext();
  if (!existing) {
    const users = await db.createCollection("users", {
      validator: {
        $jsonSchema: {
          bsonType: "object",
          required: ["name", "email", "password", "salt", "picMetaData"],
          properties: {
            name: {
              bsonType: "string",
            },
            email: {
              bsonType: "string",
            },
            password: {
              bsonType: "string",
            },
            salt: {
              bsonType: "string",
            },
            picMetaData: {
              bsonType: "object",
            },
          },
        },
      },
    });
    return users
  }
  return db.collection('users');
}

module.exports = UserModel;

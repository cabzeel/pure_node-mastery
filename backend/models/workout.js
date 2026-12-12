async function WorkoutModel(db) {
  const existing = await db.listCollections({ name: "workouts" }).hasNext();
  if (!existing) {
    const workouts = await db.createCollection("workouts", {
      validator: {
        $jsonSchema: {
          bsonType: "object",
          required: [
            "author",
            "date",
            "duration",
            "effort",
            "exercises",
            "notes",
            "sharedWith",
          ],
          properties: {
            author: { bsonType: "objectId" },
            date: { bsonType: "string" },
            duration: { bsonType: "number" },
            effort: { bsonType: "number" },
            exercises: {
              bsonType: "array",
              items: {
                bsonType: "object",
              },
            },
            notes: { bsonType: "string" },
            sharedWith: {
              bsonType: "array",
              items: {
                required: ["id", "createdAt", "lifespan"],
                properties: {
                  id: { bsonType: "objectId" },
                  createdAt: { bsonType: "date" },
                  lifespan: { bsonType: "number" },
                },
              },
            },
          },
        },
      },
    });
    return workouts;
  }
  return db.collection("workouts");
}

module.exports = WorkoutModel;

async function WorkoutModel(db) {
    const existing = await db.listCollections({name: 'workouts'}).hasNext();
    if(!existing) {
        const workouts = await db.createCollection('workouts', {
            validator: {
                $jsonSchema: {
                    bsonType: 'object',
                    required: ['id', 'authorId', 'date', 'duration', 'effort', 'exercises', 'notes', 'sharedWith'],
                    properties: {
                        id: {bsonType: 'string'},
                        authorId: {bsonType: 'string'},
                        date: {bsonType: 'string'},
                        duration: {bsonType: 'number'},
                        effort: {bsonType: 'number'},
                        exercises: {bsonType: 'array', items: {
                            bsonType: 'object'
                        }},
                        notes: {bsonType: 'string'},
                        sharedWith: {bsonType: 'array', items: {
                            bsonType: 'string'
                        }}
                    }
                }
            }
        })
        return workouts
    }
    return db.collection('workouts')
}

module.exports = WorkoutModel

async function SessionModel(db) {
    const existing = await db.listCollections({name: 'sessions'}).hasNext();
    if(!existing) {
        const sessions = await db.createCollection('sessions', {
            validator: {
                $jsonSchema: {
                    bsonType: 'object',
                    required: ['token', 'email', 'lastActivity', 'expiresAt', 'absoluteExpiresAt', 'createdAt'],
                    properties: {
                        token: {
                            bsonType: 'string'
                        }, 
                        email: {
                            bsonType: 'string'  
                        }, 
                        lastActivity: {
                            bsonType: 'number',
                        },
                        absoluteExpiresAt: {
                            bsonType: 'number'
                        }, 
                        expiresAt: {bsonType: 'number'},
                        createdAt: {bsonType: 'number'}
                    }
                }
            }
        })
        await sessions.createIndex({token: 1}, {unique: true})
        return sessions
    }
    return db.collection('sessions')
}
module.exports = SessionModel
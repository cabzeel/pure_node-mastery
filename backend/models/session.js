
async function sessionModel(db) {
    const existing = await db.listCollections({name: 'sessions'}).hasNext();
    if(!existing) {
        const sessions = await db.createCollection('sessions', {
            validator: {
                $jsonSchema: {
                    bsonType: 'object',
                    required: ['token', 'email', 'lastActivityAt', 'expiresAt', 'absolutelyExpiresAt', 'createdAt'],
                    properties: {
                        token: {
                            bsonType: 'string'
                        }, email: {
                            bsonType: 'string'  
                        }, lastActivityAt: {
                            bsonType: 'number',
                        },
                        absolutelyExpiresAt: {
                            bsonType: 'number'
                        }, 
                        expiresAt: {bsonType: 'number'},
                        createdAt: {bsonType: 'number'}
                    }
                }
            }
        })
        await sessions.createindex({token: 1}, {unique: true})
        return sessions
    }
    return db.collection('sessions')
}
module.exports = sessionModel
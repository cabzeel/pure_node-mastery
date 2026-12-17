async function NotificationModel(db) {
    const existing = await db.listCollections({name: 'notifications'}).hasNext();
    if(!existing) {
        const notifications = await db.createCollection('notifications', {
            validator: {
                $jsonSchema: {
                    bsonType: 'object',
                    required: ['message', 'type', 'actorId', 'resourceId', 'recipientId', 'createdAt', 'read'],
                    properties: {
                        message: {bsonType: 'string'},
                        type: {bsonType: 'string'},
                        actorId: {bsonType: 'objectId'},
                        recipientId: {bsonType: 'objectid'},
                        createdAt: {bsonType: 'date'},
                        read: {bsonType: 'bool'},
                        resourceId: {bsonType: 'objectId'}
                    }
                }
            }
        })
        return notifications
    }
    return db.collection('notifications')
}
module.exports = NotificationModel
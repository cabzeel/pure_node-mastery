async function NotificationModel(db) {
    const existing = await db.listCollections({name: 'notifications'}).hasNext();
    if(!existing) {
        const notifications = await db.createCollection('notifications', {
            validator: {
                $jsonSchema: {
                    bsonType: 'object',
                    required: ['id', 'message', 'type', 'actorId', 'resourceId', 'recipientId', 'createdAt', 'read'],
                    properties: {
                        id: {bsonType: 'string'},
                        message: {bsonType: 'string'},
                        type: {bsonType: 'string'},
                        actorId: {bsonType: 'string'},
                        recipientId: {bsonType: 'string'},
                        createdAt: {bsonType: 'date'},
                        read: {bsonType: 'bool'},
                        resourceId: {bsonType: 'string'}
                    }
                }
            }
        })
        return notifications
    }
    return db.collection('notifications')
}
module.exports = NotificationModel
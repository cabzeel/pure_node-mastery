const { status200 } = require("../utils/responses");
const {getRequestData, pagination} = require('../utils/parser');
const AppError = require("../middleware/AppError");
const { USERS_DB_FILE, USERS_DB } = require("../utils/state");
const {writeToDB} = require('../utils/db');
const { ObjectId } = require("mongodb");

async function getNotifications({req, res, db}) {
    const {user, query} = req;
    const {limit, offset} = query;
    const notificationsArr = await db.notifications.find({}).toArray();
    const {data, limit:pageLimit, offset: pageOffset, hasNextPage, total} = pagination(notificationsArr, limit, offset)
    return status200(res, ()=> {
        return JSON.stringify({success: true, data: {data, limit:pageLimit,offset: pageOffset, hasNextPage, total}})
    })
}

async function getUnreadCount({req, res, db}) {
    const {user} = req;
    const notifications = await db.notifications.find({read: false}).toArray();

    return status200(res, () => {
        return JSON.stringify({success: true, count: notifications.length})
    })
}
async function changeReadStatus({req, res, db}) {
    const {user, params} = req;
    const {id} =  params;
    const data = await getRequestData(req, res);
    const {read} = JSON.parse(data);
    if(typeof read !== 'boolean') {
        throw new AppError(404, 'Unexpected Datatype');
    }
    const notification = await db.notifications.findOne({_id: new ObjectId(id)});
    if(!notification) {
        throw new AppError(404, 'Resource not found')
    }
    await db.notifications.updateOne({_id: notification._id}, {
        $set: {read: read}
    })
    return status200(res, () => {
        return JSON.stringify({success: true, message: 'read status updated'})
    })
}

async function deleteNotification({req, res, db}) {
    const {user, params} = req;
    const result = await db.notifications.deleteOne({_id: new ObjectId(params.id)});
    if(result.deletedCount === 0) {
        throw new AppError(404, 'Error locating resource')
    }
    return status200(res, () => {
        return JSON.stringify({success: true, message: 'notification deleted successfully'});
    })
}
module.exports = {getNotifications, getUnreadCount, changeReadStatus, deleteNotification}
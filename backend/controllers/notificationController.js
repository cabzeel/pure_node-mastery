const { status200 } = require("../utils/responses");
const {getRequestData, pagination} = require('../utils/parser');
const AppError = require("../middleware/AppError");
const { USERS_DB_FILE, USERS_DB } = require("../utils/state");
const {writeToDB} = require('../utils/db')

function getNotifications(req, res) {
    const {user, query} = req;
    const {limit, offset} = query;
    const {data, limit:pageLimit, offset: pageOffset, hasNextPage, total} = pagination(user.notifications, limit, offset)
    return status200(res, ()=> {
        return JSON.stringify({success: true, data: {data, limit:pageLimit,offset: pageOffset, hasNextPage, total}})
    })
}

async function getUnreadCount(req, res) {
    const {user} = req;
    let notArr = [];
    for(const not of user.notifications) {
        if(not.read === false) {
            notArr.push(not)
        }
    }
    return status200(res, () => {
        return JSON.stringify({success: true, count: notArr.length})
    })
}
async function changeReadStatus(req, res) {
    const {user, params} = req;
    const {id} =  params;
    const data = await getRequestData(req, res);
    const {read} = JSON.parse(data);
    if(typeof read !== 'boolean') {
        throw new AppError(404, 'Unexpected Datatype');
    }

    const not = user.notifications.find(not => not.id === id);
    if(!not) {
        throw new AppError(404, 'Resource not found')
    }
    not.read = read;
    await writeToDB(USERS_DB_FILE, USERS_DB)
    return status200(res, () => {
        return JSON.stringify({success: true, message: 'read status updated'})
    })
}

async function deleteNotification(req, res) {
    const {user, params} = req;
    const index = user.notifications.findIndex(i => i.id === params.id);
    if(index === -1) {
        throw new AppError(404, 'Resource not found');
    }
    user.notifications.splice(index, 1);
    await writeToDB(USERS_DB_FILE, USERS_DB);
    return status200(res, () => {
        return JSON.stringify({success: true, message: 'notification deleted successfully'});
    })
}
module.exports = {getNotifications, getUnreadCount, changeReadStatus, deleteNotification}
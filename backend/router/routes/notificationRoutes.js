const { getNotifications, getUnreadCount, changeReadStatus, deleteNotification } = require("../../controllers/notificationController")
const extractTokenAndUser = require("../../middleware/extractTokenAndUser")

function notificationRoutes(router) {
    router.get('/api/notifications', extractTokenAndUser, getNotifications);
    router.get('/api/notifications/unread-count', extractTokenAndUser, getUnreadCount)
    router.patch('/api/notifications/:id', extractTokenAndUser, changeReadStatus)
    router.delete('/api/notifications/:id', extractTokenAndUser, deleteNotification);
}

module.exports = notificationRoutes
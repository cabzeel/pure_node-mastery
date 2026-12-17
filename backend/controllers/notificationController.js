const { status200 } = require("../utils/responses");
const { getRequestData, pagination } = require("../utils/parser");
const AppError = require("../middleware/AppError");
const { ObjectId } = require("mongodb");

async function getNotifications({ req, res, db }) {
  const { user, query } = req;
  const { limit, offset } = query;

  const notificationsArr = await db.notifications
    .find({ recipientId: user._id })
    .sort({ createdAt: -1 })
    .toArray();

  const {
    data,
    limit: pageLimit,
    offset: pageOffset,
    hasNextPage,
    total,
  } = pagination(notificationsArr, limit, offset);

  return status200(res, () => {
    return JSON.stringify({
      success: true,
      data: {
        data,
        limit: pageLimit,
        offset: pageOffset,
        hasNextPage,
        total,
      },
    });
  });
}

async function getUnreadCount({ req, res, db }) {
  const { user } = req;
  const count = await db.notifications.countDocuments({
    recipientId: user._id,
    read: false,
  });

  return status200(res, () => {
    return JSON.stringify({ success: true, count });
  });
}

async function changeReadStatus({ req, res, db }) {
  const { user, params } = req;
  const { id } = params;

  if (!ObjectId.isValid(id)) {
    throw new AppError(400, "Invalid notification ID");
  }

  const data = await getRequestData(req, res);
  const { read } = JSON.parse(data);

  if (typeof read !== "boolean") {
    throw new AppError(400, "Unexpected datatype");
  }

  const result = await db.notifications.updateOne(
    {
      _id: new ObjectId(id),
      recipientId: user._id,
    },
    {
      $set: { read },
    },
  );

  if (result.matchedCount === 0) {
    throw new AppError(404, "Notification not found");
  }

  return status200(res, () => {
    return JSON.stringify({
      success: true,
      message: "Read status updated",
    });
  });
}

async function deleteNotification({ req, res, db }) {
  const { user, params } = req;
  const { id } = params;

  if (!ObjectId.isValid(id)) {
    throw new AppError(400, "Invalid notification ID");
  }

  const result = await db.notifications.deleteOne({
    _id: new ObjectId(id),
    recipientId: user._id,
  });

  if (result.deletedCount === 0) {
    throw new AppError(404, "Notification not found");
  }

  return status200(res, () => {
    return JSON.stringify({
      success: true,
      message: "Notification deleted successfully",
    });
  });
}

module.exports = {
  getNotifications,
  getUnreadCount,
  changeReadStatus,
  deleteNotification,
};

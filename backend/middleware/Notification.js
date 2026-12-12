const crypto = require("crypto");
const { USERS_DB } = require("../utils/state");
class Notification {
  constructor({ message, type, actorId, resourceId, recipientId }) {
    this.createdAt = Date.now();
    this.read = false;
    this.message = message;
    this.type = type;
    this.actorId = actorId;
    this.resourceId = resourceId;
    this.recipientId = recipientId;
  }
}

module.exports = Notification;

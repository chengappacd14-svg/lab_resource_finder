const Notification = require('../models/Notification');

module.exports = (user, message) => Notification.create({ user, message });

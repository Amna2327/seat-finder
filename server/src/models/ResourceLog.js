const mongoose = require('mongoose');

const resourceLogSchema = new mongoose.Schema({
  lab: { type: mongoose.Schema.Types.ObjectId, ref: 'Lab', required: true, index: true },
  engineer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  changes: { type: mongoose.Schema.Types.Mixed, required: true },
  changedAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('ResourceLog', resourceLogSchema);
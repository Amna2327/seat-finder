const mongoose = require('mongoose');

const occupancyLogSchema = new mongoose.Schema({
  lab: { type: mongoose.Schema.Types.ObjectId, ref: 'Lab', required: true, index: true },
  engineer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  previousOccupied: { type: Number, required: true },
  newOccupied: { type: Number, required: true },
  changedAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('OccupancyLog', occupancyLogSchema);
const mongoose = require('mongoose');

const labSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    building: { type: String, required: true, trim: true, maxlength: 60 },
    capacity: { type: Number, required: true, min: 1, validate: Number.isInteger },
    occupied: {
      type: Number,
      default: 0,
      min: 0,
      validate: [
        {
          validator: Number.isInteger,
          message: 'Occupied seats must be a whole number.',
        },
        {
          validator: function (v) {
            return v <= this.capacity;
          },
          message: 'Occupied seats cannot exceed capacity.',
        },
      ],
    },
    accessibleSeats: { type: Number, default: 0, min: 0, validate: Number.isInteger },
    equipment: [{ type: String, enum: ['GPU', 'Printer', 'Mac'] }],
    occupancyUpdatedAt: { type: Date, default: Date.now },
    engineer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

labSchema.index({ name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });
module.exports = mongoose.model('Lab', labSchema);
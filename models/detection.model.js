const mongoose = require("mongoose");

const detectionSchema = new mongoose.Schema({
  imagePath: String,
  humans: [
    {
      bbox: [Number],
      score: Number,
    },
  ],
  humanCount: Number,
  gps: {
    latitude: Number,
    longitude: Number,
  },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("Detection", detectionSchema);

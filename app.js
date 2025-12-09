require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const exifr = require("exifr");

const Detection = require("./models/detection.model");

const app = express();
app.use(cors());
app.use(express.json());

// Ensure uploads folder exists
const uploadsDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir);

// Multer config - store uploaded images
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const name = Date.now() + "-" + Math.round(Math.random() * 1e9) + ext;
    cb(null, name);
  },
});
const upload = multer({ storage });

// Connect to MongoDB
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log("MongoDB connected"))
  .catch((err) => console.error(err));

/*
|--------------------------------------------------------------------------
| POST /api/detections
| Save detection: image + detected humans + GPS from EXIF
|--------------------------------------------------------------------------
*/
app.post("/api/detections", upload.single("image"), async (req, res) => {
  try {
    // Parse humans data coming as JSON string
    const humansJson = req.body.humans || "[]";
    const humans = JSON.parse(humansJson);

    let gpsData = { latitude: null, longitude: null };

    // Optional: Extract EXIF GPS (works only for image with EXIF metadata)
    if (req.file) {
      try {
        const exif = await exifr.parse(req.file.path);

        if (exif && exif.latitude && exif.longitude) {
          gpsData = {
            latitude: exif.latitude,
            longitude: exif.longitude,
          };
        }
      } catch (err) {
        console.error("EXIF reading error:", err.message);
      }
    }

    // Save detection result to MongoDB
    const doc = await Detection.create({
      imagePath: req.file ? `/uploads/${req.file.filename}` : null,
      humans,
      humanCount: humans.length,
      gps: gpsData,
    });

    res.json({ 
  success: true,
  detection: {
    ...doc._doc,
    mapLink: doc.gps.latitude && doc.gps.longitude
      ? `https://www.google.com/maps?q=${doc.gps.latitude},${doc.gps.longitude}`
      : null
  }
});

  } catch (err) {
    console.error("Error in /api/detections:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});

/*
|--------------------------------------------------------------------------
| GET /api/detections
| List all recent detections for dashboard
|--------------------------------------------------------------------------
*/
app.get("/api/detections", async (req, res) => {
  try {
    const list = await Detection.find()
      .sort({ createdAt: -1 })
      .limit(100);

    res.json({ success: true, data: list });
  } catch (err) {
    console.error("Error fetching detections:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});

/*
|--------------------------------------------------------------------------
| Serve uploaded images
|--------------------------------------------------------------------------
*/
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

/*
|--------------------------------------------------------------------------
| Start Server
|--------------------------------------------------------------------------
*/
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Backend running on port ${PORT}`));

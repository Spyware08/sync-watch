import fs from "fs";
import cloudinary from "../config/cloudinary.js";

export const uploadVideo = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        message: "Please select a video",
      });
    }

    const result = await cloudinary.uploader.upload(req.file.path, {
      resource_type: "video",
      folder: "sync-watch",
    });

    fs.unlinkSync(req.file.path);

    const video = {
      id: result.asset_id,
      title: req.file.originalname,
      videoUrl: result.secure_url,
      publicId: result.public_id,
      duration: result.duration,
    };

    return res.status(201).json({
      message: "Video uploaded successfully",
      video,
    });
  } catch (error) {
    if (req.file?.path && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }

    return res.status(500).json({
      message: error.message,
    });
  }
};

export const getVideos = async (req, res) => {
  try {
    const result = await cloudinary.api.resources({
      resource_type: "video",
      type: "upload",
      prefix: "sync-watch/",
      max_results: 100,
    });

    const videos = result.resources.map((video) => ({
      id: video.asset_id,
      title: video.public_id.split("/").pop(),
      videoUrl: video.secure_url,
      publicId: video.public_id,
      duration: video.duration,
    }));

    return res.status(200).json({
      videos,
    });
  } catch (error) {
    console.log(error);

    return res.status(500).json({
      message: error.message,
    });
  }
};
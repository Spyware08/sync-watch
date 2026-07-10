import api from "./axios";

export const uploadVideoApi = (formData) => {
  return api.post("/videos/upload", formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });
};

export const getVideosApi = () => {
  return api.get("/videos");
};

export const deleteVideoApi = (publicId) => {
  return api.delete("/videos/delete", {
    data: { publicId },
  });
};
export function getYouTubeVideoId(url) {
  if (!url || typeof url !== "string") return "";

  try {
    const parsedUrl = new URL(url.trim());
    const hostname = parsedUrl.hostname.replace(/^www\./, "");

    if (hostname === "youtu.be") {
      return parsedUrl.pathname.split("/").filter(Boolean)[0] || "";
    }

    if (
      hostname === "youtube.com" ||
      hostname === "m.youtube.com" ||
      hostname === "music.youtube.com"
    ) {
      const vParam = parsedUrl.searchParams.get("v");
      if (vParam) return vParam;

      const segments = parsedUrl.pathname.split("/").filter(Boolean);
      if (
        segments.length >= 2 &&
        ["shorts", "embed", "live", "v"].includes(segments[0])
      ) {
        return segments[1];
      }
    }

    return "";
  } catch {
    return "";
  }
}

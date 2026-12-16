export interface ChatWallpaperSettings {
  type: "default" | "preset" | "image";
  value: string; 
  dim: number;   
}

const WALLPAPER_KEY = "nori_chat_wallpaper";

export const WALLPAPER_PRESETS = [
  {
    id: "default",
    name: "Default Dark",
    css: "",
  },
  {
    id: "midnight",
    name: "Midnight Indigo",
    css: "radial-gradient(circle at top right, #1e1b4b 0%, #0f172a 55%, #090d16 100%)",
  },
  {
    id: "aurora",
    name: "Northern Aurora",
    css: "linear-gradient(135deg, #0f172a 0%, #134e4a 45%, #1e1b4b 100%)",
  },
  {
    id: "sunset",
    name: "Cosmic Purple",
    css: "linear-gradient(135deg, #18181b 0%, #3b0764 50%, #1e1b4b 100%)",
  },
  {
    id: "cyber",
    name: "Deep Ocean",
    css: "radial-gradient(circle at bottom left, #0c4a6e 0%, #111827 65%)",
  },
];

export const getChatWallpaper = (): ChatWallpaperSettings => {
  try {
    const raw = localStorage.getItem(WALLPAPER_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return { type: "default", value: "", dim: 45 };
};

export const setChatWallpaper = (settings: ChatWallpaperSettings) => {
  localStorage.setItem(WALLPAPER_KEY, JSON.stringify(settings));
  window.dispatchEvent(new Event("nori_wallpaper_changed"));
};

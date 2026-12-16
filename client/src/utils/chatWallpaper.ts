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
    sidebarBg: "",
    bubbleClass: "bg-gray-700 text-white",
  },
  {
    id: "midnight",
    name: "Midnight Indigo",
    css: "radial-gradient(circle at top right, #1e1b4b 0%, #0f172a 55%, #090d16 100%)",
    sidebarBg: "#0d1224",
    bubbleClass: "bg-indigo-600/90 text-white",
  },
  {
    id: "aurora",
    name: "Northern Aurora",
    css: "linear-gradient(135deg, #0f172a 0%, #134e4a 45%, #1e1b4b 100%)",
    sidebarBg: "#0c1f24",
    bubbleClass: "bg-teal-700/90 text-white",
  },
  {
    id: "sunset",
    name: "Cosmic Purple",
    css: "linear-gradient(135deg, #18181b 0%, #3b0764 50%, #1e1b4b 100%)",
    sidebarBg: "#1b1029",
    bubbleClass: "bg-purple-700/90 text-white",
  },
  {
    id: "cyber",
    name: "Deep Ocean",
    css: "radial-gradient(circle at bottom left, #0c4a6e 0%, #111827 65%)",
    sidebarBg: "#0b1929",
    bubbleClass: "bg-sky-700/90 text-white",
  },
];

export const getActiveTheme = () => {
  const wp = getChatWallpaper();
  if (wp.type === "preset") {
    return WALLPAPER_PRESETS.find((p) => p.css === wp.value) || WALLPAPER_PRESETS[0];
  }
  return WALLPAPER_PRESETS[0];
};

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

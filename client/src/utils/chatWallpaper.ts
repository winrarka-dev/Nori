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
    modalBg: "",
    bubbleClass: "bg-gray-700 text-white",
  },
  {
    id: "midnight",
    name: "Midnight Indigo",
    css: "radial-gradient(circle at top right, #2e2a85 0%, #17153b 52%, #0c0e1d 100%)",
    sidebarBg: "#161436",
    modalBg: "#12112b",
    bubbleClass: "bg-indigo-600 text-white shadow-md shadow-indigo-950/50",
  },
  {
    id: "aurora",
    name: "Northern Aurora",
    css: "linear-gradient(135deg, #0d5c56 0%, #104547 45%, #17153b 100%)",
    sidebarBg: "#0f3836",
    modalBg: "#0c2d2c",
    bubbleClass: "bg-teal-600 text-white shadow-md shadow-teal-950/50",
  },
  {
    id: "sunset",
    name: "Cosmic Purple",
    css: "linear-gradient(135deg, #431466 0%, #521357 50%, #230c33 100%)",
    sidebarBg: "#330e4a",
    modalBg: "#270b38",
    bubbleClass: "bg-fuchsia-700 text-white shadow-md shadow-fuchsia-950/50",
  },
  {
    id: "cyber",
    name: "Deep Ocean",
    css: "radial-gradient(circle at bottom left, #0369a1 0%, #07466b 45%, #0c1626 100%)",
    sidebarBg: "#093c5c",
    modalBg: "#072f47",
    bubbleClass: "bg-sky-600 text-white shadow-md shadow-sky-950/50",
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

import { API_URL } from "../config";

const RINGTONE_KEY = "custom_ringtone_url";

export const getCustomRingtone = (): string | null => {
  const url = localStorage.getItem(RINGTONE_KEY);
  return url ? url.replace(/^http:\/\/localhost:5000/, API_URL) : null;
};

export const setCustomRingtone = (url: string | null) => {
  if (url) {
    localStorage.setItem(RINGTONE_KEY, url);
  } else {
    localStorage.removeItem(RINGTONE_KEY);
  }
};

export const startCallSound = (type: "incoming" | "outgoing"): (() => void) => {
  const customUrl = type === "incoming" ? getCustomRingtone() : null;

  if (customUrl) {
    const audio = new Audio(customUrl);
    audio.loop = true;
    audio.play().catch((err) => {
      console.warn("Не удалось проиграть свой рингтон:", err);
    });
    return () => {
      audio.pause();
      audio.currentTime = 0;
    };
  }
  
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  
  const playTone = (freqs: number[], durationSec: number) => {
    const now = ctx.currentTime;
    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.16);

      gain.gain.setValueAtTime(0.001, now + idx * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.12, now + idx * 0.16 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.16 + durationSec);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.16);
      osc.stop(now + idx * 0.16 + durationSec);
    });
  };

  const unlockAudio = () => {
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
  };
  window.addEventListener("pointerdown", unlockAudio, { once: true });
  window.addEventListener("keydown", unlockAudio, { once: true });

  const trigger = () => {
    if (ctx.state !== "running") return;
    if (type === "incoming") {
      playTone([587.33, 880], 0.35);
    } else {
      playTone([440], 0.45);
    }
  };

  trigger();
  const interval = window.setInterval(trigger, type === "incoming" ? 2200 : 3000);

  return () => {
    clearInterval(interval);
    window.removeEventListener("pointerdown", unlockAudio);
    window.removeEventListener("keydown", unlockAudio);
    ctx.close().catch(() => {});
  };
};

const MIC_KEY = "nori_mic_device_id";
const SPEAKER_KEY = "nori_speaker_device_id";
const NOISE_LEVEL_KEY = "nori_noise_level";

export const getSelectedMicId = (): string => {
  return localStorage.getItem(MIC_KEY) || "";
};

export const setSelectedMicId = (deviceId: string) => {
  if (!deviceId) {
    localStorage.removeItem(MIC_KEY);
  } else {
    localStorage.setItem(MIC_KEY, deviceId);
  }
};

export const getSelectedSpeakerId = (): string => {
  return localStorage.getItem(SPEAKER_KEY) || "";
};

export const setSelectedSpeakerId = (deviceId: string) => {
  if (!deviceId) {
    localStorage.removeItem(SPEAKER_KEY);
  } else {
    localStorage.setItem(SPEAKER_KEY, deviceId);
  }
};

export const getNoiseLevel = (): number => {
  const saved = localStorage.getItem(NOISE_LEVEL_KEY);
  if (saved !== null && !Number.isNaN(Number(saved))) {
    return Math.min(100, Math.max(0, Number(saved)));
  }
  return 60;
};

export const setNoiseLevel = (level: number) => {
  localStorage.setItem(NOISE_LEVEL_KEY, String(Math.min(100, Math.max(0, level))));
};

export const getAudioConstraints = (): MediaTrackConstraints | boolean => {
  const micId = getSelectedMicId();
  if (micId === "none") return false;

  const level = getNoiseLevel();
  const useBrowserFilter = level > 0;

  return {
    ...(micId ? { deviceId: { ideal: micId } } : {}),
    noiseSuppression: useBrowserFilter,
    echoCancellation: useBrowserFilter,
    autoGainControl: useBrowserFilter,
  };
};

export const createProcessedAudioStream = (
  rawStream: MediaStream
): { stream: MediaStream; cleanup: () => void } => {
  return { stream: rawStream, cleanup: () => {} };
}

export const applySpeakerDevice = async (
  audioEl: HTMLMediaElement | null
): Promise<void> => {
  if (!audioEl) return;
  const speakerId = getSelectedSpeakerId();
  const elWithSink = audioEl as HTMLMediaElement & {
    setSinkId?: (id: string) => Promise<void>;
  };
  if (typeof elWithSink.setSinkId === "function") {
    try {
      await elWithSink.setSinkId(speakerId || "");
    } catch (err) {
      console.warn("Could not switch output device:", err);
    }
  }
};
const MIC_KEY = "nori_mic_device_id";
const SPEAKER_KEY = "nori_speaker_device_id";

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

export const getAudioConstraints = (): MediaTrackConstraints | boolean => {
  const micId = getSelectedMicId();
  if (micId === "none") return false;
  return micId ? { deviceId: { ideal: micId } } : true;
};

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

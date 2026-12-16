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
  const level = getNoiseLevel();
  if (level <= 0 || rawStream.getAudioTracks().length === 0) {
    return { stream: rawStream, cleanup: () => {} };
  }

  const ratio = level / 100; // от 0.01 до 1.0
  const audioCtx = new AudioContext();
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }

  const source = audioCtx.createMediaStreamSource(rawStream);

  const highPass = audioCtx.createBiquadFilter();
  highPass.type = "highpass";
  highPass.frequency.value = Math.round(60 + ratio * 100);

  const lowPass = audioCtx.createBiquadFilter();
  lowPass.type = "lowpass";
  lowPass.frequency.value = Math.round(11000 - ratio * 5500);

  const analyser = audioCtx.createAnalyser()
  analyser.fftSize = 256
  const dataArray = new Uint8Array(analyser.frequencyBinCount);

  const gateGain = audioCtx.createGain()
  gateGain.gain.value = 1

  const noiseThreshold = 4 + ratio * 38;

  const gateInterval = window.setInterval(() => {
    analyser.getByteFrequencyData(dataArray);
    const avg = dataArray.reduce((a, b) => a + b, 0) / dataArray.length
    const targetGain = avg < noiseThreshold ? 0 : 1
    gateGain.gain.setTargetAtTime(targetGain, audioCtx.currentTime, 0.03)
  }, 25);

  const destination = audioCtx.createMediaStreamDestination()

  source.connect(highPass);
  highPass.connect(lowPass)
  lowPass.connect(analyser)
  lowPass.connect(gateGain)
  gateGain.connect(destination)

  const processedStream = new MediaStream([
    ...destination.stream.getAudioTracks(),
    ...rawStream.getVideoTracks(),
  ]);

  return {
    stream: processedStream,
    cleanup: () => {
      clearInterval(gateInterval);
      audioCtx.close().catch(() => {});
    },
  }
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
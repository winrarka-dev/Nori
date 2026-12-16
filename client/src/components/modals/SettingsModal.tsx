import { useEffect, useRef, useState } from "react"
import { getCustomRingtone, setCustomRingtone, startCallSound } from "../../utils/ringtone"
import {
  getSelectedMicId,
  setSelectedMicId,
  getSelectedSpeakerId,
  setSelectedSpeakerId,
  getNoiseLevel,
  setNoiseLevel,
  createProcessedAudioStream,
} from "../../utils/audioDevices";

import {
  getChatWallpaper,
  setChatWallpaper,
  WALLPAPER_PRESETS,
  type ChatWallpaperSettings,
} from "../../utils/chatWallpaper";

import { API_URL } from "../../config"

interface SettingsModalProps {
  user: { id: string; username: string; email: string; avatar?: string | null }
  onAvatarChange: (newAvatar: string | null) => void
  onClose: () => void;
}

export const SettingsModal = ({
  user,
  onAvatarChange,
  onClose,
}: SettingsModalProps) => {
  const [activeTab, setActiveTab] = useState<"profile" | "ringtone" | "wallpaper">("profile");
  const [wallpaper, setWallpaper] = useState<ChatWallpaperSettings>(getChatWallpaper());
  const [uploadingWallpaper, setUploadingWallpaper] = useState(false);
  const wallpaperFileRef = useRef<HTMLInputElement | null>(null);

  const updateWallpaper = (next: ChatWallpaperSettings) => {
    setWallpaper(next);
    setChatWallpaper(next);
  };

  const handleWallpaperUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingWallpaper(true);
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const maxW = 1920;
        const scale = img.width > maxW ? maxW / img.width : 1;
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);

        const compressedDataUrl = canvas.toDataURL("image/jpeg", 0.82);
        updateWallpaper({
          type: "image",
          value: compressedDataUrl,
          dim: wallpaper.dim || 45,
        });
        setUploadingWallpaper(false);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  }

  const [avatarUrl, setAvatarUrl] = useState<string | null>(user.avatar || null)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const avatarFileRef = useRef<HTMLInputElement | null>(null)

  const [ringtoneUrl, setRingtoneUrl] = useState<string | null>(getCustomRingtone())
  const [uploadingRingtone, setUploadingRingtone] = useState(false)
  const [testing, setTesting] = useState(false)
  const stopTestRef = useRef<(() => void) | null>(null)
  const ringtoneFileRef = useRef<HTMLInputElement | null>(null)

  const [mics, setMics] = useState<MediaDeviceInfo[]>([])
  const [speakers, setSpeakers] = useState<MediaDeviceInfo[]>([])
  const [selectedMic, setSelectedMic] = useState<string>(getSelectedMicId())
  const [noiseLevel, setNoiseLevelState] = useState<number>(getNoiseLevel())
  const [selectedSpeaker, setSelectedSpeaker] = useState<string>(getSelectedSpeakerId())
  const [testingMic, setTestingMic] = useState(false)
  const [micLevel, setMicLevel] = useState(0)
  const stopMicTestRef = useRef<(() => void) | null>(null)
  

  const loadDevices = async (askPermission = false) => {
    try {
      if (askPermission) {
        const tempStream = await navigator.mediaDevices.getUserMedia({ audio: true })
        tempStream.getTracks().forEach((t) => t.stop())
      }
      const devices = await navigator.mediaDevices.enumerateDevices()
      setMics(devices.filter((d) => d.kind === "audioinput"))
      setSpeakers(devices.filter((d) => d.kind === "audiooutput"))
    } catch {

    }
  };

  useEffect(() => {
    if (activeTab === "ringtone") {
      loadDevices(false);
    }
    return () => {
      stopMicTestRef.current?.();
      stopMicTestRef.current = null;
      setTestingMic(false);
      setMicLevel(0);
    };
  }, [activeTab]);

  const handleClose = () => {
    stopTestRef.current?.();
    stopMicTestRef.current?.();
    onClose();
  };

  const toggleMicTest = async () => {
    if (testingMic) {
      stopMicTestRef.current?.();
      stopMicTestRef.current = null;
      setTestingMic(false);
      setMicLevel(0);
      return;
    }

    if (selectedMic === "none") return;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: selectedMic ? { deviceId: { ideal: selectedMic } } : true,
      })
      await loadDevices(false)

      const processed = createProcessedAudioStream(stream)
      const audioCtx = new AudioContext()
      const source = audioCtx.createMediaStreamSource(processed.stream)
      const analyser = audioCtx.createAnalyser()
      analyser.fftSize = 64
      source.connect(analyser)
      const dataArray = new Uint8Array(analyser.frequencyBinCount)

      const interval = window.setInterval(() => {
        analyser.getByteFrequencyData(dataArray)
        const avg = dataArray.reduce((a, b) => a + b, 0) / dataArray.length
        setMicLevel(Math.min(100, Math.round((avg / 110) * 100)))
      }, 60)

      stopMicTestRef.current = () => {
        clearInterval(interval)
        processed.cleanup()
        audioCtx.close()
        stream.getTracks().forEach((t) => t.stop())
      };
      setTestingMic(true)
    } catch {
      alert("Could not access microphone")
    }
  }

  const saveAvatarToServer = async (url: string | null) => {
    const res = await fetch(`${API_URL}/api/users/avatar`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ avatar: url }),
    });
    if (res.ok) {
      setAvatarUrl(url);
      onAvatarChange(url);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingAvatar(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch(`${API_URL}/api/upload`, {
        method: "POST",
        credentials: "include",
        body: formData,
      });

      if (res.ok) {
        const data = await res.json();
        await saveAvatarToServer(data.url);
      }
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleRingtoneUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingRingtone(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch(`${API_URL}/api/upload`, {
        method: "POST",
        credentials: "include",
        body: formData,
      });

      if (res.ok) {
        const data = await res.json();
        setCustomRingtone(data.url);
        setRingtoneUrl(data.url);
      }
    } finally {
      setUploadingRingtone(false);
    }
  };

  const togglePreview = () => {
    if (testing) {
      stopTestRef.current?.();
      stopTestRef.current = null;
      setTesting(false);
    } else {
      stopTestRef.current = startCallSound("incoming");
      setTesting(true);
    }
  };

  const resetDefaultRingtone = () => {
    stopTestRef.current?.();
    setTesting(false);
    setCustomRingtone(null);
    setRingtoneUrl(null);
    if (ringtoneFileRef.current) ringtoneFileRef.current.value = "";
  };

  return (
    <div
      onClick={handleClose}
      className="fixed inset-0 bg-black/60 z-40 flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl min-h-135 bg-gray-900 border border-gray-800 rounded-2xl text-gray-100 flex flex-col sm:flex-row overflow-hidden shadow-2xl"
      >
        <aside className="w-full sm:w-64 bg-gray-950/60 border-b sm:border-b-0 sm:border-r border-gray-800 p-4 flex flex-col gap-1.5 shrink-0">
          <p className="text-[11px] uppercase tracking-wider text-gray-500 font-bold px-2.5 pb-1">
            Settings
          </p>

          <button
            type="button"
            onClick={() => setActiveTab("profile")}
            className={`w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer flex items-center gap-2.5 ${
              activeTab === "profile"
                ? "bg-indigo-600 text-white"
                : "text-gray-400 hover:bg-gray-800 hover:text-gray-200"
            }`}
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
            <span>Profile</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("ringtone")}
            className={`w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer flex items-center gap-2.5 ${
              activeTab === "ringtone"
                ? "bg-indigo-600 text-white"
                : "text-gray-400 hover:bg-gray-800 hover:text-gray-200"
            }`}
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
              <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
            </svg>
            <span>Calls & Audio</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("wallpaper")}
            className={`w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer flex items-center gap-2.5 ${
              activeTab === "wallpaper"
                ? "bg-indigo-600 text-white"
                : "text-gray-400 hover:bg-gray-800 hover:text-gray-200"
            }`}
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
              <circle cx="9" cy="9" r="2" />
              <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
            </svg>
            <span>Chat Wallpaper</span>
          </button>
        </aside>

        <div className="flex-1 p-8 flex flex-col justify-between overflow-y-auto">
          <div>
            <div className="flex items-center justify-between border-b border-gray-800 pb-3.5 mb-5">
              <h2 className="font-bold text-base text-white">
                {activeTab === "profile"
                  ? "Profile & Avatar"
                  : activeTab === "ringtone"
                  ? "Calls & Audio Devices"
                  : "Chat Wallpaper"}
              </h2>
              <button
                type="button"
                onClick={handleClose}
                className="w-8 h-8 rounded-lg hover:bg-gray-800 text-gray-400 hover:text-white flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            {activeTab === "profile" ? (
              <div className="flex flex-col gap-5">
                <div className="flex items-center gap-4 p-4 rounded-2xl bg-gray-800/60 border border-gray-800">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl.startsWith("http") ? avatarUrl : `${API_URL}${avatarUrl}`}
                      alt={user.username}
                      className="w-18 h-18 rounded-full object-cover border-2 border-indigo-500 shrink-0"
                    />
                  ) : (
                    <div className="w-18 h-18 rounded-full bg-indigo-500 flex items-center justify-center text-2xl font-bold text-white uppercase shrink-0">
                      {user.username[0]}
                    </div>
                  )}

                  <div className="min-w-0">
                    <p className="font-bold text-lg text-white truncate">{user.username}</p>
                    <p className="text-xs text-gray-400 truncate">{user.email}</p>
                    <p className="text-[11px] text-gray-500 mt-1">
                      {avatarUrl
                        ? "Custom profile photo is set"
                        : "Using default initial letter"}
                    </p>
                  </div>
                </div>

                <input
                  ref={avatarFileRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarUpload}
                  className="hidden"
                />

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={uploadingAvatar}
                    onClick={() => avatarFileRef.current?.click()}
                    className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-semibold text-white cursor-pointer transition-colors"
                  >
                    {uploadingAvatar ? "Uploading..." : "Upload Profile Photo"}
                  </button>

                  {avatarUrl && (
                    <button
                      type="button"
                      onClick={() => saveAvatarToServer(null)}
                      className="px-4 py-2.5 rounded-xl bg-gray-800 hover:bg-red-600/80 text-sm font-medium text-gray-300 hover:text-white cursor-pointer transition-colors"
                    >
                      Remove Photo (Use Initial)
                    </button>
                  )}
                </div>
              </div>
            ) : activeTab === "ringtone" ? (
              <div className="flex flex-col gap-5">
                <div className="flex flex-col gap-2.5 pb-5 border-b border-gray-800">
                  <div className="flex items-center justify-between">
                    <p className="text-xs uppercase tracking-wider text-gray-400 font-semibold">
                      Microphone (Input Device)
                    </p>
                    <button
                      type="button"
                      onClick={() => loadDevices(true)}
                      className="text-xs text-indigo-400 hover:text-indigo-300 cursor-pointer"
                    >
                      Detect devices
                    </button>
                  </div>

                  <select
                    value={selectedMic}
                    onFocus={() => loadDevices(true)}
                    onChange={(e) => {
                      if (testingMic) {
                        stopMicTestRef.current?.();
                        setTestingMic(false);
                        setMicLevel(0);
                      }
                      setSelectedMic(e.target.value);
                      setSelectedMicId(e.target.value);
                    }}
                    className="w-full bg-gray-800 border border-gray-700 text-sm text-gray-100 px-3.5 py-2.5 rounded-xl outline-none"
                  >
                    <option value="">Default System Microphone</option>
                    <option value="none">Disabled (No Microphone)</option>
                    {mics.map((mic, idx) => (
                      <option key={mic.deviceId} value={mic.deviceId}>
                        {mic.label || `Microphone ${idx + 1}`}
                      </option>
                    ))}
                  </select>

                  {selectedMic !== "none" && (
                    <>
                      <div className="flex items-center gap-3 pt-1">
                        <button
                          type="button"
                          onClick={toggleMicTest}
                          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer shrink-0 transition-colors ${
                            testingMic
                              ? "bg-red-600 hover:bg-red-500"
                              : "bg-indigo-600 hover:bg-indigo-500"
                          }`}
                        >
                          {testingMic ? "Stop Test" : "Test Mic"}
                        </button>

                        <div className="flex-1 h-2.5 bg-gray-800 rounded-full overflow-hidden border border-gray-700">
                          <div
                            style={{ width: `${micLevel}%` }}
                            className="h-full bg-linear-to-r from-indigo-500 to-emerald-400 transition-all duration-75"
                          />
                        </div>
                      </div>

                      <div className="flex flex-col gap-2 pt-3 mt-1 border-t border-gray-800/80">
                        <div className="flex items-center justify-between">
                          <p className="text-xs uppercase tracking-wider text-gray-400 font-semibold">
                            Noise Suppression
                          </p>
                          <span className="text-xs font-mono font-semibold text-indigo-400">
                            {noiseLevel === 0 ? "Off (0%)" : `${noiseLevel}%`}
                          </span>
                        </div>

                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={noiseLevel}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setNoiseLevelState(val);
                            setNoiseLevel(val);
                          }}
                          className="w-full accent-indigo-500 cursor-pointer"
                        />

                        <div className="flex justify-between text-[10px] text-gray-500">
                          <span>Off</span>
                          <span>Medium</span>
                          <span>Maximum</span>
                        </div>
                      </div>
                    </>
                  )}
                </div>

                {speakers.length > 0 && (
                  <div className="flex flex-col gap-2.5 pb-5 border-b border-gray-800">
                    <p className="text-xs uppercase tracking-wider text-gray-400 font-semibold">
                      Output Device (Speakers / Headphones)
                    </p>

                    <select
                      value={selectedSpeaker}
                      onChange={(e) => {
                        setSelectedSpeaker(e.target.value);
                        setSelectedSpeakerId(e.target.value);
                      }}
                      className="w-full bg-gray-800 border border-gray-700 text-sm text-gray-100 px-3.5 py-2.5 rounded-xl outline-none"
                    >
                      <option value="">Default System Output</option>
                      {speakers.map((spk, idx) => (
                        <option key={spk.deviceId} value={spk.deviceId}>
                          {spk.label || `Speaker ${idx + 1}`}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="flex flex-col gap-3">
                  <p className="text-xs uppercase tracking-wider text-gray-400 font-semibold">
                    Incoming Call Ringtone
                  </p>

                  <div className="p-3.5 rounded-xl bg-gray-800/80 border border-gray-700 flex items-center justify-between gap-2">
                    <span className="text-sm text-gray-200 truncate">
                      {ringtoneUrl
                        ? "Custom audio track"
                        : "Default synthesized ringtone"}
                    </span>

                    <button
                      type="button"
                      onClick={togglePreview}
                      className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white cursor-pointer shrink-0"
                    >
                      {testing ? "Stop" : "Test"}
                    </button>
                  </div>

                  <input
                    ref={ringtoneFileRef}
                    type="file"
                    accept="audio/*"
                    onChange={handleRingtoneUpload}
                    className="hidden"
                  />

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={uploadingRingtone}
                      onClick={() => ringtoneFileRef.current?.click()}
                      className="flex-1 py-2.5 rounded-xl bg-gray-800 hover:bg-gray-700 text-sm font-medium text-white cursor-pointer transition-colors"
                    >
                      {uploadingRingtone
                        ? "Uploading..."
                        : "Upload Custom Ringtone (.mp3)"}
                    </button>

                    {ringtoneUrl && (
                      <button
                        type="button"
                        onClick={resetDefaultRingtone}
                        className="px-4 py-2.5 rounded-xl bg-gray-800 hover:bg-red-600/80 text-xs font-semibold text-gray-300 hover:text-white cursor-pointer transition-colors"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-5">
                <div
                  style={{
                    background:
                      wallpaper.type === "preset"
                        ? wallpaper.value
                        : wallpaper.type === "image"
                        ? `linear-gradient(rgba(17,24,39,${wallpaper.dim / 100}), rgba(17,24,39,${wallpaper.dim / 100})), url(${
                            wallpaper.value.startsWith("http") || wallpaper.value.startsWith("data:")
                              ? wallpaper.value
                              : `${API_URL}${wallpaper.value}`
                          }) center/cover no-repeat`
                        : "#111827",
                  }}
                  className="h-36 rounded-2xl border border-gray-800 p-4 flex flex-col justify-end gap-2 overflow-hidden"
                >
                  <div className="self-start px-3 py-1.5 rounded-2xl rounded-bl-sm bg-gray-800/90 text-xs text-gray-100 shadow">
                    Hey! Look at my new Nori chat background ✨
                  </div>
                  <div className="self-end px-3 py-1.5 rounded-2xl rounded-br-sm bg-indigo-600 text-xs text-white shadow">
                    Looks super clean!
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <p className="text-xs uppercase tracking-wider text-gray-400 font-semibold">
                    Presets
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {WALLPAPER_PRESETS.map((preset) => {
                      const isSelected =
                        (preset.id === "default" && wallpaper.type === "default") ||
                        (wallpaper.type === "preset" && wallpaper.value === preset.css);

                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() =>
                            updateWallpaper({
                              type: preset.id === "default" ? "default" : "preset",
                              value: preset.css,
                              dim: wallpaper.dim,
                            })
                          }
                          className={`p-2 rounded-xl border text-left cursor-pointer transition-all ${
                            isSelected
                              ? "border-indigo-500 bg-gray-800"
                              : "border-gray-800 bg-gray-900 hover:border-gray-700"
                          }`}
                        >
                          <div
                            style={{ background: preset.css || "#111827" }}
                            className="w-full h-10 rounded-lg border border-gray-700/60 mb-1.5"
                          />
                          <p className="text-[11px] font-medium text-gray-200 truncate">
                            {preset.name}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-col gap-2.5 pt-2 border-t border-gray-800">
                  <p className="text-xs uppercase tracking-wider text-gray-400 font-semibold">
                    Custom Image
                  </p>
                  <input
                    ref={wallpaperFileRef}
                    type="file"
                    accept="image/*"
                    onChange={handleWallpaperUpload}
                    className="hidden"
                  />
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      disabled={uploadingWallpaper}
                      onClick={() => wallpaperFileRef.current?.click()}
                      className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white cursor-pointer transition-colors"
                    >
                      {uploadingWallpaper ? "Loading..." : "Upload Background Image"}
                    </button>

                    {wallpaper.type !== "default" && (
                      <button
                        type="button"
                        onClick={() =>
                          updateWallpaper({ type: "default", value: "", dim: 45 })
                        }
                        className="px-3.5 py-2 rounded-xl bg-gray-800 hover:bg-red-600/80 text-xs font-medium text-gray-300 hover:text-white cursor-pointer transition-colors"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>

                {wallpaper.type === "image" && (
                  <div className="flex flex-col gap-1.5 pt-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-gray-400 font-medium">
                        Background Dimming
                      </span>
                      <span className="text-xs font-mono text-indigo-400">
                        {wallpaper.dim}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={85}
                      value={wallpaper.dim}
                      onChange={(e) =>
                        updateWallpaper({
                          ...wallpaper,
                          dim: Number(e.target.value),
                        })
                      }
                      className="w-full accent-indigo-500 cursor-pointer"
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
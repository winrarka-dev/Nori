import { useRef, useState } from "react"
import { getCustomRingtone, setCustomRingtone, startCallSound } from "../../utils/ringtone"
import { API_URL } from "../../config"

interface SettingsModalProps {
  user: { id: string; username: string; email: string; avatar?: string | null };
  onAvatarChange: (newAvatar: string | null) => void;
  onClose: () => void;
}

export const SettingsModal = ({
  user,
  onAvatarChange,
  onClose,
}: SettingsModalProps) => {
  const [activeTab, setActiveTab] = useState<"profile" | "ringtone">("profile");

  const [avatarUrl, setAvatarUrl] = useState<string | null>(user.avatar || null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const avatarFileRef = useRef<HTMLInputElement | null>(null);

  const [ringtoneUrl, setRingtoneUrl] = useState<string | null>(getCustomRingtone());
  const [uploadingRingtone, setUploadingRingtone] = useState(false);
  const [testing, setTesting] = useState(false);
  const stopTestRef = useRef<(() => void) | null>(null);
  const ringtoneFileRef = useRef<HTMLInputElement | null>(null);

  const handleClose = () => {
    stopTestRef.current?.();
    onClose();
  };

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
            <span>Calls & Ringtone</span>
          </button>
        </aside>

        <div className="flex-1 p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-gray-800 pb-3.5 mb-5">
              <h2 className="font-bold text-base text-white">
                {activeTab === "profile" ? "Profile & Avatar" : "Calls & Ringtone"}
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
            ) : (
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
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

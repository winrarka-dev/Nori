import { useEffect, useRef, useState } from "react";
import { EmojiGifPicker } from "./EmojiGifPicker";
import { API_URL } from "../../config";
import { getAudioConstraints, getSelectedMicId } from "../../utils/audioDevices";

export interface Attachment {
  url: string;
  name: string;
  type: string;
  waveform?: number[];
}

interface MessageInputBarProps {
  activeChannel: string;
  activeFriendName?: string;
  mode: "messenger" | "community";
  externalFile?: File | null;
  onClearExternalFile?: () => void;
  onTyping?: (isTyping: boolean) => void;
  replyTo?: { id: string; authorName: string; text: string } | null;
  editingPost?: { id: string; text: string } | null;
  onCancelReplyOrEdit?: () => void;
  onSaveEdit?: (postId: string, newText: string) => void;
  onSend: (payload: { text: string; title: string; attachment?: Attachment }) => void;
}

export const MessageInputBar = ({
  activeChannel,
  activeFriendName,
  mode,
  externalFile,
  onClearExternalFile,
  onTyping,
  replyTo,
  editingPost,
  onCancelReplyOrEdit,
  onSaveEdit,
  onSend,
}: MessageInputBarProps) => {
  const [text, setText] = useState("");
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [hoverEmoji, setHoverEmoji] = useState(false);

  const [recording, setRecording] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [liveBars, setLiveBars] = useState<number[]>(Array(28).fill(18));

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const fullWaveRef = useRef<number[]>([]);
  const shouldSendRef = useRef(true);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<number | null>(null);
  const typingTimeoutRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      audioCtxRef.current?.close();
    };
  }, []);

  useEffect(() => {
    if (externalFile) {
      setFile(externalFile);
      onClearExternalFile?.();
    }
  }, [externalFile]);

    useEffect(() => {
    if (editingPost) {
      setText(editingPost.text);
    }
  }, [editingPost]);

  const uploadBlob = async (blob: Blob, filename: string): Promise<Attachment | undefined> => {
    const formData = new FormData();
    formData.append("file", blob, filename);

    const res = await fetch(`${API_URL}/api/upload`, {
      method: "POST",
      credentials: "include",
      body: formData,
    });
    if (!res.ok) {
      console.error("Upload failed:", res.status, await res.text());
      return undefined;
    }
    return res.json();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (editingPost) {
      if (text.trim()) {
        onSaveEdit?.(editingPost.id, text.trim());
      }
      setText("");
      onCancelReplyOrEdit?.();
      return;
    }

    if ((!text.trim() && !file) || uploading) return;

    setUploading(true);
    try {
      let attachment: Attachment | undefined;
      if (file) {
        attachment = await uploadBlob(file, file.name);
      }

      onSend({ text: text.trim(), title: title.trim(), attachment });
      onTyping?.(false);
      setText("");
      setTitle("");
      setFile(null);
      setPickerOpen(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } finally {
      setUploading(false);
    }
  };

  const compressWaveform = (raw: number[], targetCount = 32): number[] => {
    if (raw.length === 0) return Array(targetCount).fill(25);
    const result: number[] = [];
    const step = raw.length / targetCount;
    for (let i = 0; i < targetCount; i++) {
      const slice = raw.slice(Math.floor(i * step), Math.floor((i + 1) * step) || i + 1);
      const maxVal = slice.length > 0 ? Math.max(...slice) : 20;
      result.push(maxVal);
    }
    return result;
  };

  const startRecording = async () => {
    if (getSelectedMicId() === "none") {
      alert("Microphone is disabled in Settings → Calls & Audio");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: getAudioConstraints(),
      });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : "";

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      const audioCtx = new AudioContext();
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);
      const dataArray = new Uint8Array(analyser.frequencyBinCount);

      audioCtxRef.current = audioCtx;
      audioChunksRef.current = [];
      fullWaveRef.current = [];
      shouldSendRef.current = true;
      setElapsedMs(0);
      setLiveBars(Array(28).fill(18));

      const startedAt = Date.now();
      timerRef.current = window.setInterval(() => {
        setElapsedMs(Date.now() - startedAt);
        analyser.getByteFrequencyData(dataArray);
        const avg = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
        const level = Math.min(100, Math.max(18, Math.round((avg / 140) * 100)));

        fullWaveRef.current.push(level);
        setLiveBars((prev) => [...prev.slice(1), level]);
      }, 80);

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        if (timerRef.current) clearInterval(timerRef.current);
        audioCtx.close();
        stream.getTracks().forEach((t) => t.stop());

        if (!shouldSendRef.current) return;

        const audioBlob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        if (audioBlob.size === 0) return;

        setUploading(true);
        try {
          const uploaded = await uploadBlob(audioBlob, `voice-${Date.now()}.webm`);
          if (uploaded) {
            onSend({
              text: "",
              title: "",
              attachment: {
                ...uploaded,
                waveform: compressWaveform(fullWaveRef.current, 32),
              },
            });
          }
        } finally {
          setUploading(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setRecording(true);
    } catch {
      alert("Не удалось получить доступ к микрофону");
    }
  };

  const stopRecording = (send: boolean) => {
    shouldSendRef.current = send;
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.requestData();
      recorder.stop();
    }
    setRecording(false);
  };

  const formatTimer = (ms: number) => {
    const totalSec = Math.floor(ms / 1000);
    const m = Math.floor(totalSec / 60).toString().padStart(2, "0");
    const s = (totalSec % 60).toString().padStart(2, "0");
    const tenths = Math.floor((ms % 1000) / 100);
    return `${m}:${s},${tenths}`;
  };

  const hasContent = text.trim().length > 0 || file !== null;

  if (recording) {
    return (
      <div className="max-w-3xl mx-auto flex items-center justify-between gap-3 bg-gray-800 px-4 py-2 rounded-2xl border border-gray-700">
        <div className="flex items-center gap-2.5 shrink-0">
          <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-ping" />
          <span className="font-mono text-sm text-white">{formatTimer(elapsedMs)}</span>
        </div>

        <div className="flex-1 h-7 flex items-center gap-0.75 overflow-hidden max-w-xs">
          {liveBars.map((bar, i) => (
            <span
              key={i}
              style={{ height: `${bar}%` }}
              className="flex-1 bg-indigo-400 rounded-full transition-all duration-75"
            />
          ))}
        </div>

        <button
          type="button"
          onClick={() => stopRecording(false)}
          className="text-sm text-indigo-400 hover:text-indigo-300 font-medium cursor-pointer"
        >
          Cancel
        </button>

        <button
          type="button"
          onClick={() => stopRecording(true)}
          title="Send voice message"
          className="w-10 h-10 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white flex items-center justify-center cursor-pointer shrink-0 shadow"
        >
          ➤
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="relative max-w-3xl mx-auto flex flex-col gap-2"
    >
      {pickerOpen && (
        <div className="absolute bottom-14 right-0 z-50">
          <EmojiGifPicker
            onSelectEmoji={(emoji) => setText((prev) => prev + emoji)}
            onSelectGif={(gifUrl, gifTitle) => {
              onSend({
                text: "",
                title: "",
                attachment: {
                  url: gifUrl,
                  name: gifTitle || "animation.gif",
                  type: "image/gif",
                },
              });
            }}
            onClose={() => setPickerOpen(false)}
          />
        </div>
      )}

      {activeChannel === "news" && (
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="News headline..."
          className="w-full bg-gray-800 text-white font-semibold px-4 py-2 rounded-xl outline-none"
        />
      )}

      {(replyTo || editingPost) && (
        <div className="flex items-center justify-between bg-gray-800/95 border-l-2 border-indigo-400 px-3.5 py-1.5 rounded-xl text-xs">
          <div className="min-w-0">
            <p className="font-bold text-indigo-300">
              {editingPost ? "Editing message" : `Replying to ${replyTo?.authorName}`}
            </p>
            <p className="text-gray-300 truncate">
              {editingPost ? editingPost.text : replyTo?.text}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (editingPost) setText("");
              onCancelReplyOrEdit?.();
            }}
            className="text-gray-400 hover:text-red-400 ml-3 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {file && (
        <div className="flex items-center justify-between bg-gray-800/90 border border-gray-700 px-3.5 py-2 rounded-xl text-xs text-gray-200">
          <span className="truncate flex items-center gap-1.5">
            <svg
              className="w-3.5 h-3.5 text-indigo-400 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48" />
            </svg>
            <span className="truncate">{file.name}</span>
          </span>
          <button
            type="button"
            onClick={() => {
              setFile(null);
              if (fileInputRef.current) fileInputRef.current.value = "";
            }}
            className="text-gray-400 hover:text-red-400 ml-3 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      <div className="flex items-center gap-1.5 sm:gap-2">
        <input
          ref={fileInputRef}
          type="file"
          onChange={(e) => setFile(e.target.files?.[0] || null)}
          className="hidden"
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          title="Attach file"
          className="group w-10 h-10 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-300 hover:text-indigo-400 flex items-center justify-center cursor-pointer shrink-0 transition-colors"
        >
          <svg
            className="w-5 h-5 transition-transform duration-200 group-hover:-rotate-12 group-hover:scale-110 group-active:scale-95"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48" />
          </svg>
        </button>

        <input
          type="text"
          value={text}
          onChange={(e) => {
            const val = e.target.value;
            setText(val);
            if (val.trim().length > 0) {
              onTyping?.(true);
              if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
              typingTimeoutRef.current = window.setTimeout(() => {
                onTyping?.(false);
              }, 2000);
            } else {
              onTyping?.(false);
            }
          }}
          placeholder={
            activeFriendName
              ? `Message @${activeFriendName}...`
              : mode === "messenger"
              ? "Write a message..."
              : `Message #${activeChannel}...`
          }
          className="flex-1 min-w-0 bg-gray-800 text-gray-100 placeholder-gray-500 px-3 sm:px-4 py-2.5 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500/60 transition-all text-sm"
        />

        <button
          type="button"
          onClick={() => setPickerOpen((prev) => !prev)}
          onMouseEnter={() => setHoverEmoji(true)}
          onMouseLeave={() => setHoverEmoji(false)}
          title="Emoji & GIF"
          className="group w-10 h-10 rounded-xl bg-gray-800 hover:bg-gray-700 text-lg flex items-center justify-center cursor-pointer shrink-0 transition-colors"
        >
          <span className="inline-block transition-transform duration-200 group-hover:scale-125 group-hover:rotate-12 group-active:scale-95 select-none">
            {pickerOpen ? "😎" : hoverEmoji ? "😄" : "😊"}
          </span>
        </button>

        {mode === "messenger" && !hasContent ? (
          <button
            type="button"
            onClick={startRecording}
            disabled={uploading}
            title="Record voice message"
            className="group w-10 h-10 rounded-xl bg-gray-800 hover:bg-indigo-600 text-gray-300 hover:text-white flex items-center justify-center cursor-pointer shrink-0 transition-colors"
          >
            <svg
              className="w-5 h-5 transition-transform duration-200 group-hover:scale-110"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
              <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
              <line x1="12" x2="12" y1="19" y2="22" />
            </svg>
          </button>
        ) : (
          <button
            type="submit"
            disabled={uploading || !hasContent}
            className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:bg-gray-700 disabled:text-gray-400 text-white font-semibold cursor-pointer transition-colors"
          >
            {uploading ? "..." : "Send"}
          </button>
        )}
      </div>
    </form>
  )
}

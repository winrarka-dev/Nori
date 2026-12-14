import { useMemo, useRef, useState } from "react";

interface VoicePlayerProps {
  url: string;
  waveform?: number[];
}

const DEFAULT_WAVE = [
  25, 45, 70, 50, 85, 60, 35, 90, 75, 40, 65, 80, 55, 30, 70, 95,
  60, 45, 75, 50, 85, 65, 40, 70, 55, 80, 45, 60, 35, 50, 30, 25,
];

export const VoicePlayer = ({ url, waveform }: VoicePlayerProps) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);

  const bars = waveform && waveform.length > 0 ? waveform : DEFAULT_WAVE;
  const freshUrl = useMemo(() => `${url}?v=${Date.now()}`, [url]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
    } else {
      audio.play().catch(() => {});
    }
  };

  const formatTime = (sec: number) => {
    if (!sec || !isFinite(sec)) return "00:00";
    const m = Math.floor(sec / 60).toString().padStart(2, "0");
    const s = Math.floor(sec % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  return (
    <div className="flex items-center gap-3 py-1 min-w-52.5 sm:min-w-60">
      <audio
        ref={audioRef}
        src={freshUrl}
        preload="auto"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setProgress(0);
        }}
        onLoadedMetadata={(e) => {
          if (isFinite(e.currentTarget.duration)) {
            setDuration(e.currentTarget.duration);
          }
        }}
        onDurationChange={(e) => {
          if (isFinite(e.currentTarget.duration)) {
            setDuration(e.currentTarget.duration);
          }
        }}
        onTimeUpdate={(e) => {
          const cur = e.currentTarget.currentTime;
          const dur = e.currentTarget.duration;
          if (isFinite(dur) && dur > 0) {
            setDuration(dur);
            setProgress(cur / dur);
          }
        }}
      />

      <button
        type="button"
        onClick={togglePlay}
        className="w-12 h-12 rounded-full bg-indigo-500 hover:bg-indigo-400 text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors shadow"
      >
        {playing ? (
          <svg className="w-7 h-7 fill-current" viewBox="0 0 24 24">
            <path d="M6 5h4v14H6zm8 0h4v14h-4z" />
          </svg>
        ) : (
          <svg className="w-7 h-7 fill-current ml-0.5" viewBox="0 0 24 24">
            <path d="M8 5v14l11-7z" />
          </svg>
        )}
      </button>

      <div className="flex-1 flex flex-col gap-1">
        <div
          onClick={(e) => {
            const audio = audioRef.current;
            if (!audio || !isFinite(audio.duration) || audio.duration <= 0) return;

            const rect = e.currentTarget.getBoundingClientRect();
            const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
            audio.currentTime = ratio * audio.duration;
            setProgress(ratio);
          }}
          className="h-7 flex items-center gap-0.5 cursor-pointer"
        >
          {bars.map((val, idx) => {
            const active = idx / bars.length <= progress;
            return (
              <span
                key={idx}
                style={{ height: `${Math.max(18, val)}%` }}
                className={`flex-1 rounded-full transition-colors ${
                  active ? "bg-white" : "bg-white/35"
                }`}
              />
            );
          })}
        </div>

        <span className="text-[11px] text-gray-300 font-mono">
          {formatTime(duration)}
        </span>
      </div>
    </div>
  );
};

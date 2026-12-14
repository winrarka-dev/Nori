import { useEffect, useState } from "react";
import EmojiPicker, { Theme } from "emoji-picker-react";
import { API_URL } from "../../config";

interface EmojiGifPickerProps {
  onSelectEmoji: (emoji: string) => void;
  onSelectGif: (gifUrl: string, title: string) => void;
  onClose: () => void;
}

interface GifItem {
  id: string;
  title: string;
  previewUrl: string;
  fullUrl: string;
}

export const EmojiGifPicker = ({
  onSelectEmoji,
  onSelectGif,
  onClose,
}: EmojiGifPickerProps) => {
  const [tab, setTab] = useState<"emoji" | "gif">("emoji");
  const [gifQuery, setGifQuery] = useState("");
  const [gifs, setGifs] = useState<GifItem[]>([]);
  const [loadingGifs, setLoadingGifs] = useState(false);

  useEffect(() => {
    if (tab !== "gif") return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoadingGifs(true);
      try {
        const q = gifQuery.trim();
        const url = new URL(`${API_URL}/api/gifs`);
        if (q) url.searchParams.set("q", q);

        const res = await fetch(url.toString(), {
          credentials: "include",
          signal: controller.signal,
        });
        const json = await res.json();
        if (Array.isArray(json.data)) {
          setGifs(
            json.data.map((item: any) => ({
              id: item.id,
              title: item.title || "GIF",
              previewUrl:
                item.images?.fixed_width_small?.url ||
                item.images?.fixed_width?.url,
              fullUrl:
                item.images?.downsized_medium?.url ||
                item.images?.original?.url,
            }))
          );
        }
      } catch {
        // Игнорируем отменённый запрос
      } finally {
        setLoadingGifs(false);
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [tab, gifQuery]);

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="w-85 sm:w-96 bg-gray-900 border border-gray-700/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col"
    >
      <div className="flex items-center border-b border-gray-800 px-2 pt-1.5 bg-gray-900">
        <button
          type="button"
          onClick={() => setTab("emoji")}
          className={`flex-1 py-2 text-xs font-bold tracking-wide border-b-2 transition-colors cursor-pointer ${
            tab === "emoji"
              ? "border-indigo-500 text-indigo-400"
              : "border-transparent text-gray-400 hover:text-gray-200"
          }`}
        >
          Emoji
        </button>
        <button
          type="button"
          onClick={() => setTab("gif")}
          className={`flex-1 py-2 text-xs font-bold tracking-wide border-b-2 transition-colors cursor-pointer ${
            tab === "gif"
              ? "border-indigo-500 text-indigo-400"
              : "border-transparent text-gray-400 hover:text-gray-200"
          }`}
        >
          GIFs
        </button>
        <button
          type="button"
          onClick={onClose}
          className="px-2.5 py-1.5 text-gray-400 hover:text-white text-sm cursor-pointer"
          title="Close"
        >
          ✕
        </button>
      </div>

      {tab === "emoji" ? (
        <EmojiPicker
          theme={Theme.DARK}
          width="100%"
          height={360}
          searchPlaceholder="Поиск эмодзи..."
          previewConfig={{ showPreview: false }}
          onEmojiClick={(emojiData) => onSelectEmoji(emojiData.emoji)}
        />
      ) : (
        <div className="h-96 flex flex-col p-2.5 gap-2">
          <input
            type="text"
            value={gifQuery}
            onChange={(e) => setGifQuery(e.target.value)}
            placeholder="Поиск GIF на любом языке..."
            className="w-full bg-gray-800 text-white text-xs px-3 py-2 rounded-xl outline-none border border-gray-700 focus:border-indigo-500 shrink-0"
          />

          <div className="flex-1 overflow-y-auto grid grid-cols-2 gap-2 pr-1 scrollbar-thin [scrollbar-color:#4b5563_transparent]">
            {loadingGifs ? (
              <p className="col-span-2 text-center text-xs text-gray-400 py-8">
                Загрузка GIF...
              </p>
            ) : gifs.length === 0 ? (
              <p className="col-span-2 text-center text-xs text-gray-400 py-8">
                Ничего не найдено
              </p>
            ) : (
              gifs.map((gif) => (
                <button
                  key={gif.id}
                  type="button"
                  onClick={() => {
                    onSelectGif(gif.fullUrl, gif.title);
                    onClose();
                  }}
                  className="h-28 rounded-xl overflow-hidden bg-gray-800 hover:ring-2 hover:ring-indigo-500 cursor-pointer transition-all"
                >
                  <img
                    src={gif.previewUrl}
                    alt={gif.title}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
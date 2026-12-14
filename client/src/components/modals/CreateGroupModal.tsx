import { useState } from "react"
import type { FriendUser } from "./FriendsModal"
import { API_URL } from "../../config"

export interface ChatGroup {
  _id: string;
  name: string;
  ownerId: string;
  members: string[];
  createdAt: string;
}

interface CreateGroupModalProps {
  friends: FriendUser[];
  onClose: () => void;
  onCreated: (group: ChatGroup) => void;
}

export const CreateGroupModal = ({
  friends,
  onClose,
  onCreated,
}: CreateGroupModalProps) => {
  const [name, setName] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);

  const toggleMember = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || creating) return;

    setCreating(true);
    try {
      const res = await fetch(`${API_URL}/api/groups`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ name: name.trim(), memberIds: selectedIds }),
      });

      if (res.ok) {
        const data = await res.json();
        onCreated(data.group);
        onClose();
      }
    } finally {
      setCreating(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 bg-black/60 z-40 flex items-center justify-center p-4"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-gray-900 border border-gray-800 rounded-2xl p-5 text-gray-100 flex flex-col gap-4 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-gray-800 pb-3">
          <h2 className="font-bold text-base text-white">Создать группу</h2>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-gray-800 text-gray-400 hover:text-white cursor-pointer"
          >
            ✕
          </button>
        </div>

        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Название группы..."
          autoFocus
          className="w-full bg-gray-800 text-white text-sm px-3.5 py-2.5 rounded-xl outline-none border border-gray-700 focus:border-indigo-500"
        />

        <div className="flex flex-col gap-1.5">
          <p className="text-xs uppercase tracking-wider text-gray-400 font-semibold">
            Участники ({selectedIds.length})
          </p>

          <div className="max-h-56 overflow-y-auto flex flex-col gap-1.5 pr-1">
            {friends.length === 0 ? (
              <p className="text-xs text-gray-400 py-3">
                Сначала добавьте друзей, чтобы пригласить их в группу.
              </p>
            ) : (
              friends.map((friend) => {
                const checked = selectedIds.includes(friend._id);
                return (
                  <button
                    key={friend._id}
                    type="button"
                    onClick={() => toggleMember(friend._id)}
                    className={`flex items-center justify-between p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      checked
                        ? "bg-indigo-600/20 border-indigo-500 text-white"
                        : "bg-gray-800/70 border-transparent text-gray-300 hover:bg-gray-800"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-indigo-500 flex items-center justify-center text-xs font-bold text-white uppercase shrink-0">
                        {friend.avatar ? (
                          <img
                            src={friend.avatar}
                            alt={friend.username}
                            className="w-full h-full rounded-full object-cover"
                          />
                        ) : (
                          friend.username[0]
                        )}
                      </div>
                      <span className="text-sm font-medium truncate">
                        {friend.username}
                      </span>
                    </div>

                    <span
                      className={`w-5 h-5 rounded-md flex items-center justify-center text-xs font-bold ${
                        checked
                          ? "bg-indigo-500 text-white"
                          : "border border-gray-600 text-transparent"
                      }`}
                    >
                      ✓
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <button
          type="submit"
          disabled={!name.trim() || creating}
          className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:bg-gray-800 disabled:text-gray-500 text-sm font-semibold text-white cursor-pointer transition-colors"
        >
          {creating ? "Создание..." : "Создать группу"}
        </button>
      </form>
    </div>
  )
}

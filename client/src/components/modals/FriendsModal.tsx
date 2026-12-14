import { useState } from "react";

export interface FriendUser {
  _id: string;
  username: string;
  email: string;
  avatar?: string | null;
  friends?: string[];
  friendRequests?: string[];
}

interface FriendsModalProps {
  currentUserId: string;
  allUsers: FriendUser[];
  myFriendIds: string[];
  myRequestIds: string[];
  onClose: () => void;
  onAccept: (requesterId: string) => void;
  onDecline: (requesterId: string) => void;
  onSendRequest: (toUserId: string) => void;
  onOpenChat: (friendId: string) => void;
}

export const FriendsModal = ({
  currentUserId,
  allUsers,
  myFriendIds,
  myRequestIds,
  onClose,
  onAccept,
  onDecline,
  onSendRequest,
  onOpenChat,
}: FriendsModalProps) => {
  const [search, setSearch] = useState("");

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 bg-black/55 z-40 flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-gray-900 border border-gray-800 rounded-2xl p-5 text-gray-100 flex flex-col gap-4 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-base text-white">Friends</h2>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-gray-800 text-gray-400 hover:text-white cursor-pointer"
          >
            ✕
          </button>
        </div>

        {myRequestIds.length > 0 && (
          <div className="flex flex-col gap-2">
            <p className="text-xs uppercase tracking-wider text-gray-400">Requests</p>
            {allUsers
              .filter((u) => myRequestIds.includes(u._id))
              .map((reqUser) => (
                <div
                  key={reqUser._id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-gray-800"
                >
                  <span className="text-sm font-medium truncate">{reqUser.username}</span>
                  <div className="flex gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onAccept(reqUser._id)}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold cursor-pointer"
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => onDecline(reqUser._id)}
                      className="px-2.5 py-1 rounded-lg bg-gray-700 hover:bg-red-600 text-xs font-semibold cursor-pointer"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))}
          </div>
        )}

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by username..."
          className="w-full bg-gray-800 text-white text-sm px-3.5 py-2 rounded-xl outline-none"
        />

        <div className="flex flex-col gap-2 max-h-60 overflow-y-auto">
          {allUsers
            .filter(
              (u) =>
                u._id !== currentUserId &&
                u.username.toLowerCase().includes(search.toLowerCase())
            )
            .map((u) => {
              const isFriend = myFriendIds.includes(u._id);
              const alreadySent = (u.friendRequests || []).includes(currentUserId);
              const incoming = myRequestIds.includes(u._id);

              return (
                <div
                  key={u._id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-gray-800/70"
                >
                  <span className="text-sm font-medium truncate">{u.username}</span>

                  {isFriend ? (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenChat(u._id);
                      }}
                      className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold cursor-pointer"
                    >
                      Message
                    </button>
                  ) : incoming ? (
                    <button
                      type="button"
                      onClick={() => onAccept(u._id)}
                      className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold cursor-pointer"
                    >
                      Accept
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={alreadySent}
                      onClick={() => onSendRequest(u._id)}
                      className="px-3 py-1 rounded-lg bg-gray-700 hover:bg-gray-600 disabled:opacity-50 text-xs font-semibold cursor-pointer"
                    >
                      {alreadySent ? "Sent" : "+ Friend"}
                    </button>
                  )}
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
};

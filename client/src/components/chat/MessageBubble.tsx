import type { Attachment } from "./MessageInputBar";
import { VoicePlayer } from "./VoicePlayer";
import type { FriendUser } from "../modals/FriendsModal";
import { API_URL } from "../../config";

export interface ChatPost {
  _id: string;
  channel: string;
  authorId: string;
  authorName: string;
  text: string;
  title?: string;
  attachment?: Attachment | null;
  createdAt: string;
}

interface MessageBubbleProps {
  post: ChatPost;
  currentUser: { id: string; role?: string };
  isDm: boolean;
  allUsers: FriendUser[];
  myFriendIds: string[];
  myRequestIds: string[];
  myBubbleClass?: string;
  onSelectDm: (userId: string) => void;
  onAcceptFriend: (userId: string) => void;
  onSendFriendRequest: (userId: string) => void;
  onDeletePost: (postId: string) => void;
}

export const MessageBubble = ({
  post,
  currentUser,
  isDm,
  allUsers,
  myFriendIds,
  myRequestIds,
  myBubbleClass = "bg-gray-700 text-white",
  onSelectDm,
  onAcceptFriend,
  onSendFriendRequest,
  onDeletePost,
}: MessageBubbleProps) => {
  const hasMedia = Boolean(
    post.attachment &&
      (post.attachment.type.startsWith("image/") ||
        post.attachment.type.startsWith("video/"))
  );

  const fileUrl = post.attachment?.url.replace(/^http:\/\/localhost:5000/, API_URL);

  const isVoice = Boolean(
    post.attachment &&
      (post.attachment.type.startsWith("audio/") ||
        post.attachment.name.startsWith("voice-"))
  );

  const isMe = post.authorId === currentUser.id;
  const author = allUsers.find((u) => u._id === post.authorId);
  const authorAvatar = author?.avatar;

  return (
    <div className={`flex items-end gap-2 ${isMe ? "justify-end" : "justify-start"}`}>
      {!isMe && (
        authorAvatar ? (
          <img
            src={authorAvatar.startsWith("http") ? authorAvatar : `${API_URL}${authorAvatar}`}
            alt={post.authorName}
            title={post.authorName}
            className="w-8 h-8 rounded-full object-cover shrink-0 border border-gray-700"
          />
        ) : (
          <div
            className="w-8 h-8 rounded-full bg-indigo-500 flex items-center justify-center text-xs font-bold text-white uppercase shrink-0"
            title={post.authorName}
          >
            {post.authorName[0]}
          </div>
        )
      )}

      <div
        className={`max-w-md relative group ${
          hasMedia && !post.text
            ? "p-0 bg-transparent"
            : `${
                hasMedia ? "p-1.5" : isVoice ? "px-3 py-2" : "px-3.5 py-2"
              } rounded-2xl ${
                isMe
                  ? `${myBubbleClass} rounded-br-sm`
                  : "bg-gray-800 text-gray-100 rounded-bl-sm"
              }`
        }`}
      >
        <div className="min-w-0">
          {!isMe && !isDm && (() => {
            const isFriend = myFriendIds.includes(post.authorId);
            const alreadySent = (author?.friendRequests || []).includes(currentUser.id);
            const incoming = myRequestIds.includes(post.authorId);

            return (
              <div className="flex items-center gap-2 mb-0.5">
                <span className="font-bold text-xs text-indigo-400">
                  {post.authorName}
                </span>

                {isFriend ? (
                  <button
                    type="button"
                    onClick={() => onSelectDm(post.authorId)}
                    className="text-[10px] text-emerald-400 hover:underline cursor-pointer"
                  >
                    DM
                  </button>
                ) : incoming ? (
                  <button
                    type="button"
                    onClick={() => onAcceptFriend(post.authorId)}
                    className="text-[10px] text-amber-400 hover:underline cursor-pointer"
                  >
                    Accept
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={alreadySent}
                    onClick={() => onSendFriendRequest(post.authorId)}
                    className="text-[10px] text-gray-400 hover:text-white disabled:opacity-50 cursor-pointer"
                  >
                    {alreadySent ? "Sent" : "+ Friend"}
                  </button>
                )}
              </div>
            );
          })()}

          {post.attachment && (
            <div className={post.text ? "mb-1" : ""}>
              {post.attachment.type.startsWith("image/") ? (
                <img
                  src={fileUrl}
                  alt={post.attachment.name}
                  className="max-w-xs max-h-64 rounded-xl object-cover"
                />
              ) : post.attachment.type.startsWith("video/") ? (
                <video
                  src={fileUrl}
                  controls
                  className="max-w-xs max-h-64 rounded-xl"
                />
              ) : post.attachment.type.startsWith("audio/") ||
                post.attachment.name.startsWith("voice-") ? (
                <VoicePlayer
                  url={fileUrl || ""}
                  waveform={post.attachment.waveform}
                />
              ) : (
                <a
                  href={fileUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-900/70 text-indigo-300 hover:underline text-xs"
                >
                  📄 {post.attachment.name}
                </a>
              )}
            </div>
          )}

          {post.text && (
            <p className="text-sm leading-snug wrap-break-word">{post.text}</p>
          )}

          <span
            className={
              hasMedia && !post.text
                ? "absolute bottom-2 right-2 px-1.5 py-0.5 rounded-md bg-black/60 text-[10px] text-white"
                : "block text-[10px] text-gray-400 text-right mt-0.5 leading-none"
            }
          >
            {new Date(post.createdAt).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </span>
        </div>

        {(isMe || currentUser.role === "admin") && (
          <button
            type="button"
            onClick={() => onDeletePost(post._id)}
            className="opacity-0 group-hover:opacity-100 absolute -top-2 -right-2 w-6 h-6 rounded-full bg-gray-900 border border-gray-700 text-[11px] text-gray-300 hover:text-red-400 flex items-center justify-center cursor-pointer transition-opacity shadow"
            title="Delete"
          >
            🗑️
          </button>
        )}
      </div>
    </div>
  );
};

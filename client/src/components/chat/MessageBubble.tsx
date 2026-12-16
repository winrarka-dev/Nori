import { useEffect, useRef, useState } from "react";
import type { Attachment } from "./MessageInputBar";
import { VoicePlayer } from "./VoicePlayer";
import type { FriendUser } from "../modals/FriendsModal";
import { API_URL } from "../../config";

export interface ReplyPreview {
  id: string;
  authorName: string;
  text: string;
}

export interface ChatPost {
  _id: string;
  channel: string;
  authorId: string;
  authorName: string;
  text: string;
  title?: string;
  attachment?: Attachment | null;
  replyTo?: ReplyPreview | null;
  edited?: boolean;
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
  isHighlighted?: boolean;
  onReply: (post: ChatPost) => void;
  onEdit: (post: ChatPost) => void;
  onJumpToMessage: (postId: string) => void;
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
  isHighlighted = false,
  onReply,
  onEdit,
  onJumpToMessage,
  onSelectDm,
  onAcceptFriend,
  onSendFriendRequest,
  onDeletePost,
}: MessageBubbleProps) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [menuOpen]);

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
    <div
      id={`msg-${post._id}`}
      className={`flex items-end gap-2 rounded-2xl px-1.5 py-0.5 transition-all duration-500 ${
        isMe ? "justify-end" : "justify-start"
      } ${isHighlighted ? "bg-indigo-500/25 ring-2 ring-indigo-400/60" : ""}`}
    >
      {!isMe &&
        (authorAvatar ? (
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
        ))}

      <div
        className={`max-w-md relative group ${
          hasMedia && !post.text && !post.replyTo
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
          {!isMe &&
            !isDm &&
            (() => {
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

          {post.replyTo && (
            <button
              type="button"
              onClick={() => onJumpToMessage(post.replyTo!.id)}
              className="w-full text-left mb-1.5 pl-2.5 pr-2 py-1 rounded-lg bg-black/25 hover:bg-black/35 border-l-2 border-indigo-300 transition-colors cursor-pointer block"
            >
              <p className="text-[11px] font-bold text-indigo-200 truncate">
                {post.replyTo.authorName}
              </p>
              <p className="text-xs text-gray-200/85 truncate">
                {post.replyTo.text}
              </p>
            </button>
          )}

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
              hasMedia && !post.text && !post.replyTo
                ? "absolute bottom-2 right-2 px-1.5 py-0.5 rounded-md bg-black/60 text-[10px] text-white"
                : "block text-[10px] text-gray-300/75 text-right mt-0.5 leading-none"
            }
          >
            {post.edited && <span className="mr-1 italic opacity-80">edited</span>}
            {new Date(post.createdAt).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </span>
        </div>

        <div
          ref={menuRef}
          className={`absolute -top-2 ${isMe ? "-left-3" : "-right-3"} z-20`}
        >
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            className={`w-6 h-6 rounded-full bg-gray-900/95 border border-gray-700 text-gray-300 hover:text-white flex items-center justify-center cursor-pointer transition-opacity shadow ${
              menuOpen ? "opacity-100" : "opacity-0 group-hover:opacity-100"
            }`}
            title="Actions"
          >
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
              <circle cx="12" cy="5" r="2" />
              <circle cx="12" cy="12" r="2" />
              <circle cx="12" cy="19" r="2" />
            </svg>
          </button>

          {menuOpen && (
            <div
              className={`mt-1 w-32 rounded-xl bg-gray-900 border border-gray-700 shadow-xl py-1 text-xs text-gray-200 flex flex-col ${
                isMe ? "origin-top-left left-0" : "origin-top-right right-0"
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onReply(post);
                }}
                className="px-3 py-1.5 text-left hover:bg-gray-800 flex items-center gap-2 cursor-pointer"
              >
                <svg className="w-3.5 h-3.5 text-indigo-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="9 17 4 12 9 7" />
                  <path d="M20 18v-2a4 4 0 0 0-4-4H4" />
                </svg>
                <span>Reply</span>
              </button>

              {isMe && post.text && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onEdit(post);
                  }}
                  className="px-3 py-1.5 text-left hover:bg-gray-800 flex items-center gap-2 cursor-pointer"
                >
                  <svg className="w-3.5 h-3.5 text-amber-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
                  </svg>
                  <span>Edit</span>
                </button>
              )}

              {(isMe || currentUser.role === "admin") && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onDeletePost(post._id);
                  }}
                  className="px-3 py-1.5 text-left hover:bg-gray-800 text-red-400 flex items-center gap-2 cursor-pointer"
                >
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 6h18" />
                    <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                    <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                  </svg>
                  <span>Delete</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
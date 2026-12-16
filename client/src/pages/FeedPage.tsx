import { useEffect, useRef, useState } from "react";
import type { Socket } from "socket.io-client";
import { MessageInputBar, type Attachment } from "../components/chat/MessageInputBar";
import { SettingsModal } from "../components/modals/SettingsModal";
import { ProfileDrawer } from "../components/modals/ProfileDrawer";
import { FriendsModal, type FriendUser } from "../components/modals/FriendsModal";
import { MessengerSidebar } from "../components/chat/MessengerSidebar";
import { MessageBubble, type ChatPost } from "../components/chat/MessageBubble";
import { CreateGroupModal, type ChatGroup } from "../components/modals/CreateGroupModal";
import type { ActiveCallState } from "../App";
import { API_URL } from "../config";
import { getChatWallpaper, getActiveTheme, type ChatWallpaperSettings } from "../utils/chatWallpaper";


const getDmChannel = (idA: string, idB: string) =>
  `dm:${[idA, idB].sort().join("_")}`;

interface FeedPageProps {
  user: { id: string; email: string; username: string; role?: string; avatar?: string | null };
  socket: Socket | null;
  onlineIds: string[];
  onStartCall: (call: ActiveCallState) => void;
  onLogout: () => void;
  mode: "messenger" | "community";
  onGoHome: () => void;
  activeCall?: { peer: { id: string; username: string }; isVideo: boolean } | null;
  callMinimized?: boolean;
  callSeconds?: number;
  onExpandCall?: () => void;
}

const getDayKey = (isoDate: string) => {
  const d = new Date(isoDate);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
};

const formatChatDateLabel = (isoDate: string): string => {
  const msgDate = new Date(isoDate);
  const now = new Date();

  const startOfMsg = new Date(msgDate.getFullYear(), msgDate.getMonth(), msgDate.getDate());
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const diffDays = Math.round(
    (startOfToday.getTime() - startOfMsg.getTime()) / (1000 * 60 * 60 * 24)
  );

  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays >= 2 && diffDays <= 9) return `${diffDays} days ago`;

  return msgDate.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    ...(msgDate.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}),
  });
};

export const FeedPage = ({
  user,
  socket,
  onlineIds,
  onStartCall,
  onLogout,
  mode,
  onGoHome,
  activeCall,
  callMinimized,
  callSeconds = 0,
  onExpandCall,
}: FeedPageProps) => {
  const [activeChannel, setActiveChannel] = useState<string>(() => {
    if (mode === "community") return "general";
    const params = new URLSearchParams(window.location.search);
    return params.get("chat") || "";
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [friendsModalOpen, setFriendsModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);

  const [createGroupOpen, setCreateGroupOpen] = useState(false);
  const [groups, setGroups] = useState<ChatGroup[]>([]);
  const [allUsers, setAllUsers] = useState<FriendUser[]>([]);
  const [unreadByChannel, setUnreadByChannel] = useState<Record<string, number>>({});

  const [posts, setPosts] = useState<ChatPost[]>([]);
  const [replyToPost, setReplyToPost] = useState<{ id: string; authorName: string; text: string } | null>(null);
  const [editingPost, setEditingPost] = useState<{ id: string; text: string } | null>(null);
  const [highlightedPostId, setHighlightedPostId] = useState<string | null>(null);

  const handleJumpToMessage = (targetId: string) => {
    const el = document.getElementById(`msg-${targetId}`);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    setHighlightedPostId(targetId);
    window.setTimeout(() => {
      setHighlightedPostId((prev) => (prev === targetId ? null : prev));
    }, 2000);
  };
  const [typingByChannel, setTypingByChannel] = useState<
    Record<string, { userId: string; username: string }>
  >({});
  const [isDragging, setIsDragging] = useState(false);
  const [droppedFile, setDroppedFile] = useState<File | null>(null);

  const activeChannelRef = useRef(activeChannel);
  activeChannelRef.current = activeChannel;
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const messagesListRef = useRef<HTMLDivElement | null>(null);
  const isNearBottomRef = useRef(true);

  const handleMessagesScroll = () => {
    const el = messagesContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom < 120;
    isNearBottomRef.current = nearBottom;
    setShowScrollDown(!nearBottom);
    if (nearBottom) {
      setUnreadInOpenChat(0);
    }
  };
  const [showScrollDown, setShowScrollDown] = useState(false);
  const [unreadInOpenChat, setUnreadInOpenChat] = useState(0);

  const scrollToBottom = () => {
    isNearBottomRef.current = true;
    setShowScrollDown(false);
    setUnreadInOpenChat(0);
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const [wallpaper, setWallpaper] = useState<ChatWallpaperSettings>(getChatWallpaper());
  const activeTheme = getActiveTheme();

  useEffect(() => {
    const syncWallpaper = () => setWallpaper(getChatWallpaper());
    window.addEventListener("nori_wallpaper_changed", syncWallpaper);
    return () => window.removeEventListener("nori_wallpaper_changed", syncWallpaper);
  }, []);

  useEffect(() => {
    isNearBottomRef.current = true;
    setShowScrollDown(false);
    setUnreadInOpenChat(0);
    const el = messagesContainerRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [activeChannel]);

  useEffect(() => {
    if (posts.length === 0) return;
    const lastPost = posts[posts.length - 1];
    const isMyLastPost = lastPost?.authorId === user.id;

    if (isNearBottomRef.current || isMyLastPost) {
      isNearBottomRef.current = true;
      setShowScrollDown(false);
      setUnreadInOpenChat(0);
      requestAnimationFrame(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
      });
    } else {
      setUnreadInOpenChat((prev) => prev + 1);
    }
  }, [posts.length, user.id]);

  useEffect(() => {
    const listEl = messagesListRef.current;
    const containerEl = messagesContainerRef.current;
    if (!listEl || !containerEl) return;

    const observer = new ResizeObserver(() => {
      if (isNearBottomRef.current) {
        containerEl.scrollTop = containerEl.scrollHeight;
      }
    });

    observer.observe(listEl);
    return () => observer.disconnect();
  }, [activeChannel]);

  const selectChannel = (channel: string) => {
    setActiveChannel(channel);
    setMobileMenuOpen(false);
    if (mode === "messenger") {
      const nextUrl = channel
        ? `/messenger?chat=${encodeURIComponent(channel)}`
        : "/messenger";
      window.history.replaceState({}, "", nextUrl);
    }
    setUnreadByChannel((prev) => {
      if (!prev[channel]) return prev;
      const next = { ...prev };
      delete next[channel];
      return next;
    });
  };

  const isDm = activeChannel.startsWith("dm:") 
  const isGroup = activeChannel.startsWith("group:")
  const activeGroup = isGroup
    ? groups.find((g) => `group:${g._id}` === activeChannel)
    : undefined;
  const canPost = activeChannel === "general" || isDm || isGroup || user.role === "admin"

  const loadUsers = () => {
    fetch(`${API_URL}/api/users`, { credentials: "include" })
      .then((res) => res.json())
      .then((data) => {
        if (data.users) setAllUsers(data.users);
      });
  };

  const loadGroups = () => {
    fetch(`${API_URL}/api/groups`, { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.groups) setGroups(data.groups);
      });
  };

  useEffect(() => {
    loadUsers();
    loadGroups();
  }, []);

    useEffect(() => {
    if (!socket) return;

    const handleNewPost = (newPost: ChatPost) => {
      setPosts((prev) =>
        prev.some((p) => p._id === newPost._id) ? prev : [...prev, newPost]
      );

      const isMyGroup =
        newPost.channel.startsWith("group:") &&
        groups.some((g) => `group:${g._id}` === newPost.channel);

      if (
        newPost.authorId !== user.id &&
        (newPost.channel.startsWith("dm:") || isMyGroup) &&
        newPost.channel !== activeChannelRef.current
      ) {
        setUnreadByChannel((prev) => ({
          ...prev,
          [newPost.channel]: (prev[newPost.channel] || 0) + 1,
        }));
      }
    };

    const handlePostDeleted = (deletedId: string) => {
      setPosts((prev) => prev.filter((p) => p._id !== deletedId));
    };

    const handleGroupCreated = (newGroup: ChatGroup) => {
      setGroups((prev) =>
        prev.some((g) => g._id === newGroup._id) ? prev : [newGroup, ...prev]
      );
    };

    const handleUserTyping = ({
      channel,
      userId,
      username,
      isTyping,
    }: {
      channel: string;
      userId: string;
      username: string;
      isTyping: boolean;
    }) => {
      if (userId === user.id) return;
      setTypingByChannel((prev) => {
        const next = { ...prev };
        if (isTyping) {
          next[channel] = { userId, username };
        } else {
          delete next[channel];
        }
        return next;
      });
    };

    const handlePostEdited = ({ postId, text }: { postId: string; text: string }) => {
      setPosts((prev) =>
        prev.map((p) => (p._id === postId ? { ...p, text, edited: true } : p))
      );
    };

    socket.on("new_post", handleNewPost);
    socket.on("post_deleted", handlePostDeleted);
    socket.on("group_created", handleGroupCreated);
    socket.on("user_typing", handleUserTyping);
    socket.on("post_edited", handlePostEdited);

    return () => {
      socket.off("new_post", handleNewPost);
      socket.off("post_deleted", handlePostDeleted);
      socket.off("group_created", handleGroupCreated);
      socket.off("user_typing", handleUserTyping);
      socket.off("post_edited", handlePostEdited);
    };
  }, [socket, user.id, groups]);

  useEffect(() => {
    if (mode === "community") {
      setActiveChannel("general");
    } else if (activeChannel === "general") {
      setActiveChannel("");
    }
  }, [mode]);

  useEffect(() => {
    if (!activeChannel) return;
    fetch(`${API_URL}/api/posts/${activeChannel}`, {
      credentials: "include",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.posts) setPosts(data.posts);
      });
  }, [activeChannel]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && mode === "messenger" && activeChannel) {
        selectChannel("");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mode, activeChannel]);

const handleSendPost = ({
    text,
    title,
    attachment,
  }: {
    text: string;
    title: string;
    attachment?: Attachment;
  }) => {
    socket?.emit("send_post", {
      channel: activeChannel,
      authorId: user.id,
      authorName: user.username,
      title,
      text,
      attachment,
      replyTo: replyToPost,
    });
    setReplyToPost(null);
  };
  
  const handleSaveEdit = (postId: string, newText: string) => {
    socket?.emit("edit_post", { postId, userId: user.id, text: newText });
    setEditingPost(null);
  };

  const handleDeletePost = (postId: string) => {
    socket?.emit("delete_post", postId);
  };

  const sendFriendRequest = async (toUserId: string) => {
    await fetch(`${API_URL}/api/friends/request`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ fromUserId: user.id, toUserId }),
    });
    loadUsers();
  };

  const acceptFriend = async (requesterId: string) => {
    await fetch(`${API_URL}/api/friends/accept`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ userId: user.id, requesterId }),
    });
    loadUsers();
  };

  const declineFriend = async (requesterId: string) => {
    await fetch(`${API_URL}/api/friends/decline`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ userId: user.id, requesterId }),
    });
    loadUsers();
  };

  const me = allUsers.find((u) => u._id === user.id);
  const myFriendIds = me?.friends || [];
  const myRequestIds = me?.friendRequests || [];
  const friendsList = allUsers.filter(
    (u) => u._id !== user.id && myFriendIds.includes(u._id)
  );
  const activeFriend = isDm
    ? allUsers.find((u) => getDmChannel(user.id, u._id) === activeChannel)
    : undefined;

  const visiblePosts =
    isDm && (!activeFriend || !myFriendIds.includes(activeFriend._id))
      ? []
      : posts.filter((p) => p.channel === activeChannel);
    
  useEffect(() => {
    if (mode !== "messenger" || !activeChannel || allUsers.length === 0) return;

    if (activeChannel.startsWith("dm:")) {
      const participants = activeChannel.replace("dm:", "").split("_");
      const isParticipant = participants.includes(user.id);
      const otherUserId = participants.find((id) => id !== user.id);
      const isFriend = otherUserId ? myFriendIds.includes(otherUserId) : false;

      if (!isParticipant || !isFriend) {
        setActiveChannel("");
        window.history.replaceState({}, "", "/messenger");
      }
    }

    if (activeChannel.startsWith("group:")) {
      const groupId = activeChannel.replace("group:", "");
      const isMember = groups.some((g) => g._id === groupId);
      if (groups.length > 0 && !isMember) {
        setActiveChannel("");
        window.history.replaceState({}, "", "/messenger");
      }
    }
  }, [activeChannel, allUsers, myFriendIds, groups, mode, user.id]);

  return (
    <div className="h-screen flex bg-gray-900 text-gray-100 overflow-hidden select-none">
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 bg-black/60 z-20 md:hidden"
        />
      )}

      {mode === "messenger" && (
        <MessengerSidebar
          currentUserId={user.id}
          friendsList={friendsList}
          groupsList={groups}
          onlineIds={onlineIds}
          themeBg={activeTheme.sidebarBg}
          activeChannel={activeChannel}
          unreadByChannel={unreadByChannel}
          mobileMenuOpen={mobileMenuOpen}
          typingByChannel={typingByChannel}
          onCloseMobileMenu={() => setMobileMenuOpen(false)}
          onOpenProfile={() => setProfileOpen(true)}
          onOpenFriends={() => {
            setFriendsModalOpen(true);
            loadUsers();
          }}
          onOpenCreateGroup={() => setCreateGroupOpen(true)}
          onSelectChannel={selectChannel}
          getDmChannel={getDmChannel}
        />
      )}

      <main
        onDragOver={(e) => {
          e.preventDefault();
          if (canPost && activeChannel) setIsDragging(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) {
            setIsDragging(false);
          }
        }}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          const f = e.dataTransfer?.files?.[0];
          if (f && canPost && activeChannel) setDroppedFile(f);
        }}
        className="relative overflow-hidden flex-1 flex flex-col min-w-0 bg-[#1d1f35]"
      >
        {isDragging && (
          <div className="absolute inset-3 z-50 rounded-2xl border-2 border-dashed border-indigo-400 bg-gray-900/85 backdrop-blur-sm flex flex-col items-center justify-center gap-2 pointer-events-none">
            <svg className="w-10 h-10 text-indigo-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" x2="12" y1="3" y2="15" />
            </svg>
            <p className="text-lg font-bold text-white">
              Drop file to attach to{" "}
              {activeFriend ? `@${activeFriend.username}` : "Lounge Room"}
            </p>
            <p className="text-xs text-gray-400">
              Photos, videos or documents up to 50 MB
            </p>
          </div>
        )}

        {wallpaper.type === "default" ? (
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <div
              className="absolute inset-0"
              style={{
                backgroundImage: `url("data:image/svg+xml,%3Csvg width='140' height='140' viewBox='0 0 120 120' xmlns='http://w3.org fill='none' stroke='%23a5b4fc' stroke-width='1.5' stroke-opacity='0.14' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M20 25h18a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H26l-6 5v-5a4 4 0 0 1-4-4V29a4 4 0 0 1 4-4z'/%3E%3Cpath d='M82 22l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8z'/%3E%3Ccircle cx='30' cy='85' r='8'/%3E%3Cpath d='M30 81v4l3 2'/%3E%3Cpath d='M78 78a10 10 0 0 1 14 0m-11 4a6 6 0 0 1 8 0m-4 4h.01'/%3E%3Cpath d='M56 52c2-3 6-3 8 0s6 3 8 0'/%3E%3C/g%3E%3C/svg%3E")`,
                backgroundSize: "140px 140px",
              }}
            />
            <div className="absolute -top-24 -left-20 w-72 h-72 rounded-full bg-indigo-500/15 blur-3xl" />
            <div className="absolute top-1/3 -right-24 w-80 h-80 rounded-full bg-cyan-500/10 blur-3xl" />
            <div className="absolute -bottom-28 left-1/3 w-72 h-72 rounded-full bg-fuchsia-500/10 blur-3xl" />
          </div>
        ) : (
          <div
            style={{
              background:
                wallpaper.type === "preset"
                  ? wallpaper.value
                  : `linear-gradient(rgba(17,24,39,${wallpaper.dim / 100}), rgba(17,24,39,${wallpaper.dim / 100})), url(${
                      wallpaper.value.startsWith("http") || wallpaper.value.startsWith("data:")
                        ? wallpaper.value
                        : `${API_URL}${wallpaper.value}`
                    }) center/cover no-repeat`,
            }}
            className="pointer-events-none absolute inset-0 transition-all"
          />
        )}

         <header
          className={`relative z-10 h-12 px-4 flex items-center gap-3 border-b shadow-sm shrink-0 transition-colors ${
            wallpaper.type !== "default"
              ? "bg-gray-900/65 backdrop-blur-md border-white/10"
              : "border-[#1f2023]"
          }`}
        >
          <button
            type="button"
            onClick={() => {
              if (mode === "community") {
                setProfileOpen(true);
              } else {
                setMobileMenuOpen(true);
              }
            }}
            className={`${
              mode === "messenger" ? "md:hidden" : ""
            } text-gray-300 hover:text-white text-xl cursor-pointer`}
            aria-label="Open menu"
          >
            ☰
          </button>

          <h1 className="font-bold text-white truncate">
            {activeFriend
              ? activeFriend.username
              : activeGroup
              ? `${activeGroup.name} (${activeGroup.members.length} уч.)`
              : mode === "messenger"
              ? "Messenger"
              : "Lounge Room"}
          </h1>

          {activeCall && callMinimized && (
            <div
              onClick={onExpandCall}
              className="flex-1 mx-2 h-8 px-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 hover:bg-emerald-500/25 flex items-center justify-between gap-2 cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping shrink-0" />
                <span className="text-xs font-semibold text-emerald-300 truncate">
                  In call with {activeCall.peer.username}
                </span>
                {callSeconds > 0 && (
                  <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-200 font-mono text-[11px] font-semibold shrink-0">
                    {Math.floor(callSeconds / 60).toString().padStart(2, "0")}:
                    {(callSeconds % 60).toString().padStart(2, "0")}
                  </span>
                )}
              </div>
              <span className="text-[11px] font-bold text-white bg-emerald-600 px-2.5 py-0.5 rounded-lg shrink-0">
                Return
              </span>
            </div>
          )}

          {activeFriend && (
            <div className="ml-auto flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onStartCall({
                    peer: { id: activeFriend._id, username: activeFriend.username },
                    isVideo: false,
                  })
                }
                title="Voice call"
                className="w-9 h-9 rounded-xl bg-gray-800/90 hover:bg-indigo-600 text-gray-300 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                <svg
                  className="w-4.5 h-4.5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                </svg>
              </button>

              <button
                type="button"
                onClick={() =>
                  onStartCall({
                    peer: { id: activeFriend._id, username: activeFriend.username },
                    isVideo: true,
                  })
                }
                title="Video call"
                className="w-9 h-9 rounded-xl bg-gray-800/90 hover:bg-indigo-600 text-gray-300 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                <svg
                  className="w-4.5 h-4.5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="m22 8-6 4 6 4V8Z" />
                  <rect width="14" height="12" x="2" y="6" rx="2" ry="2" />
                </svg>
              </button>
            </div>
          )}
        </header>
        {mode === "messenger" && !activeChannel ? (
          <div className="relative z-10 flex-1 flex items-center justify-center p-6">
            <div className="px-4 py-2 rounded-full bg-gray-800/80 border border-gray-700/60 text-sm text-gray-300 shadow">
              Select a chat to start messaging
            </div>
          </div>
        ) : (
          <>
            <div
              ref={messagesContainerRef}
              onScroll={handleMessagesScroll}
              className="relative z-10 flex-1 overflow-y-auto p-4 sm:p-6 select-text"
            >
              <div ref={messagesListRef} className="max-w-3xl mx-auto flex flex-col gap-2.5">
                 {visiblePosts.map((post, index) => {
                    const prevPost = index > 0 ? visiblePosts[index - 1] : null;
                    const showDateDivider =
                      !prevPost || getDayKey(prevPost.createdAt) !== getDayKey(post.createdAt);

                    return (
                      <div key={post._id} className="flex flex-col gap-2.5">
                        {showDateDivider && (
                          <div className="sticky top-2 z-10 my-2 flex justify-center">
                            <span className="px-3 py-1 rounded-full bg-gray-900/75 backdrop-blur-md border border-white/10 text-[11px] font-medium text-gray-300 shadow-sm">
                              {formatChatDateLabel(post.createdAt)}
                            </span>
                          </div>
                        )}

                        <MessageBubble
                          post={post}
                          currentUser={user}
                          isDm={isDm}
                          allUsers={allUsers}
                          myFriendIds={myFriendIds}
                          myRequestIds={myRequestIds}
                          myBubbleClass={activeTheme.bubbleClass}
                          isHighlighted={highlightedPostId === post._id}
                          onReply={(target) => {
                            setEditingPost(null);
                            setReplyToPost({
                              id: target._id,
                              authorName: target.authorName,
                              text: target.text || target.attachment?.name || "Media",
                            });
                          }}
                          onEdit={(target) => {
                            setReplyToPost(null);
                            setEditingPost({ id: target._id, text: target.text });
                          }}
                          onJumpToMessage={handleJumpToMessage}
                          onSelectDm={(userId) => selectChannel(getDmChannel(user.id, userId))}
                          onAcceptFriend={acceptFriend}
                          onSendFriendRequest={sendFriendRequest}
                          onDeletePost={handleDeletePost}
                        />
                      </div>
                    );
                  })}
                <div ref={messagesEndRef} />
              </div>
            </div>
            {showScrollDown && (
              <div className="absolute bottom-22 right-6 z-20 flex flex-col items-center">
                {unreadInOpenChat > 0 && (
                  <span className="-mb-2 z-10 min-w-6 h-6 px-1.5 rounded-full bg-indigo-500 text-white text-xs font-bold flex items-center justify-center shadow-md border-2 border-gray-900">
                    {unreadInOpenChat > 99 ? "99+" : unreadInOpenChat}
                  </span>
                )}

                <button
                  type="button"
                  onClick={scrollToBottom}
                  title="Вниз к новым сообщениям"
                  className="w-10 h-10 rounded-full bg-gray-800/95 hover:bg-indigo-600 border border-gray-700 text-white shadow-lg flex items-center justify-center cursor-pointer transition-colors"
                >
                  <svg
                    className="w-5 h-5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </button>
              </div>
            )}

            <div className="relative z-10 p-2.5 sm:p-4">
              {typingByChannel[activeChannel] && (
                <div className="max-w-3xl mx-auto mb-2 flex items-center gap-2 text-xs text-indigo-300 font-medium">
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-indigo-500/15 border border-indigo-500/30">
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce [animation-delay:-0.3s]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce [animation-delay:-0.15s]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce" />
                  </span>
                  <span>{typingByChannel[activeChannel].username} печатает...</span>
                </div>
              )}

              {canPost ? (
                <MessageInputBar
                  activeChannel={activeChannel}
                  activeFriendName={activeFriend?.username || activeGroup?.name}
                  mode={mode}
                  externalFile={droppedFile}
                  onClearExternalFile={() => setDroppedFile(null)}
                  onTyping={(isTyping) => {
                    if (socket && activeChannel) {
                      socket.emit("typing", {
                        channel: activeChannel,
                        userId: user.id,
                        username: user.username,
                        isTyping,
                      });
                    }
                  }}
                  replyTo={replyToPost}
                  editingPost={editingPost}
                  onCancelReplyOrEdit={() => {
                    setReplyToPost(null);
                    setEditingPost(null);
                  }}
                  onSaveEdit={handleSaveEdit}
                  onSend={handleSendPost}
                />
              ) : (
                <p className="text-center text-sm text-gray-400">
                  Only admins can post in #{activeChannel}.
                </p>
              )}
            </div>
          </>
        )}
      </main>

      {profileOpen && (
        <ProfileDrawer
          user={{ ...user, avatar: me?.avatar }}
          requestCount={myRequestIds.length}
          onClose={() => setProfileOpen(false)}
          onGoHome={onGoHome}
          onOpenFriends={() => {
            setFriendsModalOpen(true);
            loadUsers();
          }}
          onOpenSettings={() => setSettingsModalOpen(true)}
          onLogout={onLogout}
        />
      )}

      {friendsModalOpen && (
        <FriendsModal
          currentUserId={user.id}
          allUsers={allUsers}
          myFriendIds={myFriendIds}
          myRequestIds={myRequestIds}
          onClose={() => setFriendsModalOpen(false)}
          onAccept={acceptFriend}
          onDecline={declineFriend}
          onSendRequest={sendFriendRequest}
          onOpenChat={(friendId) => selectChannel(getDmChannel(user.id, friendId))}
        />
      )}
      
      {createGroupOpen && (
        <CreateGroupModal
          friends={friendsList}
          onClose={() => setCreateGroupOpen(false)}
          onCreated={(newGroup) => {
            setGroups((prev) =>
              prev.some((g) => g._id === newGroup._id) ? prev : [newGroup, ...prev]
            );
            selectChannel(`group:${newGroup._id}`);
          }}
        />
      )}

        {settingsModalOpen && (
          <SettingsModal
            user={{ ...user, avatar: me?.avatar }}
            onAvatarChange={(newAvatar) => {
              setAllUsers((prev) =>
                prev.map((u) => (u._id === user.id ? { ...u, avatar: newAvatar } : u))
              );
            }}
            onClose={() => setSettingsModalOpen(false)}
          />
        )}
    </div>
  );
};
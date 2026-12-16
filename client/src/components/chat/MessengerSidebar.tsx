import type { FriendUser } from "../modals/FriendsModal";
import type { ChatGroup } from "../modals/CreateGroupModal";

interface MessengerSidebarProps {
  currentUserId: string;
  friendsList: FriendUser[];
  groupsList: ChatGroup[];
  onlineIds: string[];
  activeChannel: string;
  themeBg?: string;
  typingByChannel?: Record<string, { userId: string; username: string }>; // 👈 1. Сюда в интерфейс
  unreadByChannel: Record<string, number>;
  mobileMenuOpen: boolean;
  onCloseMobileMenu: () => void;
  onOpenProfile: () => void;
  onOpenFriends: () => void;
  onOpenCreateGroup: () => void;
  onSelectChannel: (channel: string) => void;
  getDmChannel: (idA: string, idB: string) => string;
}

export const MessengerSidebar = ({
  currentUserId,
  friendsList,
  groupsList,
  onlineIds,
  activeChannel,
  unreadByChannel,
  mobileMenuOpen,
  onCloseMobileMenu,
  onOpenProfile,
  onOpenFriends,
  onOpenCreateGroup,
  onSelectChannel,
  getDmChannel,
  themeBg,
  typingByChannel = {}, // 👈 2. И сюда в параметры компонента
}: MessengerSidebarProps) => {
  return (
    <div
      className={`fixed inset-y-0 left-0 z-30 flex transition-transform duration-200 md:static md:translate-x-0 ${
        mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
      }`}
    >
      <aside
        style={themeBg ? { backgroundColor: themeBg } : undefined}
        className={`w-18 flex flex-col items-center py-3 gap-3 shrink-0 transition-colors ${
          themeBg ? "" : "bg-gray-900"
        }`}
      >
        <button
          type="button"
          onClick={onOpenProfile}
          className="w-12 h-12 rounded-2xl bg-gray-800 hover:bg-gray-700 text-gray-200 text-xl flex items-center justify-center cursor-pointer transition-colors"
          title="Menu"
          aria-label="Open menu"
        >
          ☰
        </button>

        <div className="w-8 h-1 bg-gray-700 rounded-full" />

        <span className="text-[10px] uppercase tracking-wider text-gray-500 font-semibold">
          Chats
        </span>

        <div className="flex flex-col gap-2.5 overflow-y-auto items-center w-full">
          {groupsList.map((group) => {
            const groupChannel = `group:${group._id}`;
            const unreadCount = unreadByChannel[groupChannel] ?? 0;

            return (
              <button
                key={group._id}
                type="button"
                onClick={() => onSelectChannel(groupChannel)}
                className={`relative w-11 h-11 rounded-2xl text-gray-200 font-bold flex items-center justify-center transition-colors cursor-pointer uppercase shrink-0 ${
                  activeChannel === groupChannel
                    ? "bg-indigo-600"
                    : "bg-gray-800 hover:bg-gray-700"
                }`}
                title={`${group.name} (${group.members.length} участников)`}
              >
                {group.name[0]}

                {unreadCount > 0 && (
                  <span className="absolute right-0 top-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[11px] font-bold text-white leading-none">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </button>
            );
          })}

          {friendsList.map((friend) => {
            const isOnline = onlineIds.includes(friend._id);
            const dmChannel = getDmChannel(currentUserId, friend._id);
            const unreadCount = unreadByChannel[dmChannel] ?? 0;

            return (
              <button
                key={friend._id}
                type="button"
                onClick={() => onSelectChannel(dmChannel)}
                className={`relative w-11 h-11 rounded-full text-gray-200 font-semibold flex items-center justify-center transition-colors cursor-pointer uppercase shrink-0 ${
                  activeChannel === dmChannel
                    ? "bg-indigo-600"
                    : "bg-gray-800 hover:bg-gray-700"
                }`}
                title={`${friend.username} (${isOnline ? "Online" : "Offline"})`}
              >
                {friend.avatar ? (
                  <img
                    src={friend.avatar}
                    alt={friend.username}
                    className="w-full h-full rounded-full object-cover"
                  />
                ) : (
                  friend.username[0]
                )}

                {unreadCount > 0 && (
                  <span className="absolute right-0 top-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[11px] font-bold text-white leading-none">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}

                <span
                  className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-gray-900 ${
                    isOnline ? "bg-emerald-500" : "bg-gray-500"
                  }`}
                />
              </button>
            );
          })}
        </div>
      </aside>

      <aside 
        style={themeBg ? { backgroundColor: themeBg } : undefined}
        className={`w-60 flex flex-col justify-between transition-colors ${
          themeBg ? "border-r border-white/10 brightness-110" : "bg-gray-800"
        }`}
      >
        <div className="overflow-y-auto">
          <div className="h-12 px-4 flex items-center justify-between border-b border-[#1f2023] font-bold text-white shadow-sm">
            <span>Direct Messages</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onOpenCreateGroup}
                title="Создать группу"
                className="w-7 h-7 rounded-lg hover:bg-gray-700 text-gray-300 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                <svg
                  className="w-4 h-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              </button>
              <button
                type="button"
                onClick={onOpenFriends}
                title="Добавить друга"
                className="w-7 h-7 rounded-lg hover:bg-gray-700 text-gray-300 hover:text-white text-lg leading-none flex items-center justify-center cursor-pointer transition-colors"
              >
                +
              </button>
              <button
                type="button"
                onClick={onCloseMobileMenu}
                className="md:hidden text-gray-400 hover:text-white text-xl cursor-pointer"
              >
                ✕
              </button>
            </div>
          </div>

          <div className="p-2 flex flex-col gap-1">
            {groupsList.map((group) => {
              const groupChannel = `group:${group._id}`;
              const unreadCount = unreadByChannel[groupChannel] ?? 0;

              return (
                <button
                  key={group._id}
                  type="button"
                  onClick={() => onSelectChannel(groupChannel)}
                  className={`flex items-center gap-3 px-2.5 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                    activeChannel === groupChannel
                      ? "bg-gray-700/90 text-white"
                      : "text-gray-300 hover:bg-gray-700/50 hover:text-white"
                  }`}
                >
                  <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center text-sm font-bold text-white uppercase shrink-0">
                    {group.name[0]}
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold truncate leading-tight">
                      {group.name}
                    </p>
                    <p className="text-xs text-gray-400 truncate leading-tight mt-0.5">
                      Группа · {group.members.length} уч.
                    </p>
                  </div>

                  {unreadCount > 0 && (
                    <span className="min-w-5 h-5 px-1.5 rounded-full bg-indigo-500 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                      {unreadCount > 99 ? "99+" : unreadCount}
                    </span>
                  )}
                </button>
              );
            })}

            {friendsList.map((friend) => {
              const dmChannel = getDmChannel(currentUserId, friend._id);
              const isOnline = onlineIds.includes(friend._id);
              const unreadCount = unreadByChannel[dmChannel] ?? 0;

              return (
                <button
                  key={friend._id}
                  type="button"
                  onClick={() => onSelectChannel(dmChannel)}
                  className={`flex items-center gap-3 px-2.5 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                    activeChannel === dmChannel
                      ? "bg-gray-700/90 text-white"
                      : "text-gray-300 hover:bg-gray-700/50 hover:text-white"
                  }`}
                >
                  <div className="relative w-9 h-9 rounded-full bg-indigo-500 flex items-center justify-center text-sm font-bold text-white uppercase shrink-0">
                    {friend.avatar ? (
                      <img
                        src={friend.avatar}
                        alt={friend.username}
                        className="w-full h-full rounded-full object-cover"
                      />
                    ) : (
                      friend.username[0]
                    )}
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-gray-800 ${
                        isOnline ? "bg-emerald-500" : "bg-gray-500"
                      }`}
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold truncate leading-tight">
                      {friend.username}
                    </p>
                    {typingByChannel[dmChannel] ? (
                      <p className="text-xs text-indigo-400 font-medium truncate leading-tight mt-0.5 flex items-center gap-0.5">
                        <span>печатает</span>
                        <span className="inline-flex">
                          <span className="animate-bounce [animation-delay:-0.3s]">.</span>
                          <span className="animate-bounce [animation-delay:-0.15s]">.</span>
                          <span className="animate-bounce">.</span>
                        </span>
                      </p>
                    ) : (
                      <p
                        className={`text-xs truncate leading-tight mt-0.5 ${
                          isOnline ? "text-emerald-400" : "text-gray-400"
                        }`}
                      >
                        {isOnline ? "Online" : "Offline"}
                      </p>
                    )}
                    
                  </div>
                  {unreadCount > 0 && (
                    <span className="min-w-5 h-5 px-1.5 rounded-full bg-indigo-500 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                      {unreadCount > 99 ? "99+" : unreadCount}
                    </span>
                  )}
                </button>
              );
            })}

            {friendsList.length === 0 && groupsList.length === 0 && (
              <p className="px-2.5 py-3 text-xs text-gray-400">
                Пока нет чатов. Нажмите + чтобы добавить друзей или 👥 чтобы создать группу.
              </p>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
};
                      

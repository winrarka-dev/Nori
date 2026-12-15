import { API_URL } from "../../config"

interface ProfileDrawerProps {
  user: { id: string; email: string; username: string; avatar?: string | null }
  requestCount: number
  onClose: () => void
  onGoHome: () => void
  onOpenFriends: () => void
  onOpenSettings: () => void
  onLogout: () => void
}

export const ProfileDrawer = ({
  user,
  requestCount,
  onClose,
  onGoHome,
  onOpenFriends,
  onOpenSettings,
  onLogout,
}: ProfileDrawerProps) => {
  return (
    <div onClick={onClose} className="fixed inset-0 bg-black/55 z-40 flex">
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-72 sm:w-80 h-full bg-gray-900 border-r border-gray-800 text-gray-100 flex flex-col justify-between p-4 shadow-2xl"
      >
        <div>
          <div className="flex items-start justify-between gap-2 pb-4 border-b border-gray-800">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 rounded-full bg-indigo-500 flex items-center justify-center text-lg font-bold text-white uppercase shrink-0">
                {user.avatar ? (
                  <img
                    src={user.avatar.startsWith("http") ? user.avatar : `${API_URL}${user.avatar}`}
                    alt={user.username}
                    className="w-11 h-11 rounded-full object-cover shrink-0"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-full bg-indigo-500 flex items-center justify-center font-bold text-white shrink-0">
                    {user.username?.[0]?.toUpperCase()}
                  </div>
                )}
              </div>
              <div className="min-w-0">
                <p className="font-bold text-base text-white truncate">{user.username}</p>
                <p className="text-xs text-gray-400 truncate">{user.email}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg hover:bg-gray-800 text-gray-400 hover:text-white flex items-center justify-center cursor-pointer shrink-0 transition-colors"
              aria-label="Close menu"
            >
              ✕
            </button>
          </div>

          <div className="pt-3 flex flex-col gap-1 text-sm">
            <button
              type="button"
              onClick={() => {
                onClose();
                onGoHome();
              }}
              className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-gray-800 text-indigo-400 font-semibold cursor-pointer transition-colors"
            >
              ← Home (Switch mode)
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenFriends();
              }}
              className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-gray-800 text-gray-200 cursor-pointer transition-colors"
            >
              <span>Friends</span>
              {requestCount > 0 && (
                <span className="min-w-5 h-5 px-1.5 rounded-full bg-red-600 text-white text-[11px] font-bold flex items-center justify-center">
                  {requestCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSettings();
              }}
              className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-gray-800 text-gray-200 cursor-pointer transition-colors"
            >
              Settings
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="w-full py-2.5 rounded-xl bg-gray-800 hover:bg-red-600 text-red-400 hover:text-white text-sm font-semibold cursor-pointer transition-colors"
        >
          Log out
        </button>
      </div>
    </div>
  );
};

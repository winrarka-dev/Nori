interface HomePageProps {
  user: { id: string; email: string; username: string; role?: string } | null;
  onOpenAuth: () => void;
  onSelectMode: (mode: "messenger" | "community") => void;
}

export const HomePage = ({ user, onOpenAuth, onSelectMode }: HomePageProps) => {
  const handleChoose = (mode: "messenger" | "community") => {
    if (!user) {
      onOpenAuth();
    } else {
      onSelectMode(mode);
    }
  };

  return (
    <div className="min-h-screen bg-[#1d1f35] text-white flex flex-col justify-between relative overflow-hidden">

      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-24 -left-20 w-80 h-80 rounded-full bg-indigo-500/20 blur-3xl" />
        <div className="absolute bottom-10 -right-20 w-80 h-80 rounded-full bg-cyan-500/15 blur-3xl" />
      </div>

      <header className="relative z-10 max-w-5xl w-full mx-auto px-6 py-5 flex items-center justify-between">
        <div className="flex items-center gap-2.5 font-bold text-lg">
          <span className="w-8 h-8 rounded-xl bg-indigo-600 flex items-center justify-center text-sm">
            NR
          </span>
          <span>Nori</span>
        </div>

        {user ? (
          <button
            type="button"
            onClick={() => onSelectMode("messenger")}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-semibold cursor-pointer transition-colors"
          >
            Open App ({user.username})
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-4 py-2 rounded-xl bg-gray-800 hover:bg-gray-700 border border-gray-700 text-sm font-semibold cursor-pointer transition-colors"
          >
            Sign In / Register
          </button>
        )}
      </header>

      <main className="relative z-10 max-w-4xl w-full mx-auto px-6 py-10 text-center flex flex-col items-center gap-8">
        <div className="max-w-xl">
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight mb-3">
            One platform. Two spaces.
          </h1>
          <p className="text-gray-400 text-sm sm:text-base">
            Switch between private messaging with friends or join the open community lounge.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 w-full">

          <button
            type="button"
            onClick={() => handleChoose("messenger")}
            className="group text-left p-6 rounded-2xl bg-gray-900/80 border border-gray-800 hover:border-indigo-500 transition-all cursor-pointer flex flex-col justify-between gap-6 shadow-xl"
          >
            <div>
              <div className="w-12 h-12 rounded-2xl bg-indigo-600/20 text-indigo-400 flex items-center justify-center text-2xl mb-4">
                <svg
                  className="w-5 h-5 text-indigo-400"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
              </div>
              <h2 className="text-xl font-bold text-white mb-1.5">Messenger</h2>
              <p className="text-sm text-gray-400">
                Direct messages, friend requests, online status and live voice/video calls.
              </p>
            </div>
            <span className="text-sm font-semibold text-indigo-400 group-hover:translate-x-1 transition-transform">
              Open Messenger →
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleChoose("community")}
            className="group text-left p-6 rounded-2xl bg-gray-900/80 border border-gray-800 hover:border-cyan-500 transition-all cursor-pointer flex flex-col justify-between gap-6 shadow-xl"
          >
            <div>
              <div className="w-12 h-12 rounded-2xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center text-2xl mb-4">
                <svg
                  className="w-5 h-5 text-sky-400"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="10" />
                  <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
                  <path d="M2 12h20" />
                </svg>
              </div>
              <h2 className="text-xl font-bold text-white mb-1.5">Lounge Room</h2>
              <p className="text-sm text-gray-400">
                General chat, news feed, media sharing and admin announcements.
              </p>
            </div>
            <span className="text-sm font-semibold text-cyan-400 group-hover:translate-x-1 transition-transform">
              Enter Lounge →
            </span>
          </button>
        </div>
      </main>

      <footer className="relative z-10 text-center text-xs text-gray-500 py-5">
        Nori • Built with React, Node.js & Socket.IO
      </footer>
    </div>
  );
};
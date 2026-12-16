import { useEffect, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { FeedPage } from "./pages/FeedPage";
import { HomePage } from "./pages/HomePage";
import { LoginForm } from "./components/auth/LoginForm";
import { RegisterForm } from "./components/auth/RegisterForm";
import { CallModal, type IncomingCallData } from "./components/call/CallModal";
import { API_URL } from "./config";

interface User {
  id: string;
  email: string;
  username: string;
  role?: string;
  avatar?: string | null;
}

export interface ActiveCallState {
  peer: { id: string; username: string };
  isVideo: boolean;
  offer?: RTCSessionDescriptionInit | null;
}

type AppRoute = "/" | "/login" | "/messenger" | "/lounge";

const normalizePath = (pathname: string): AppRoute => {
  if (pathname === "/messenger") return "/messenger";
  if (pathname === "/lounge") return "/lounge";
  if (pathname === "/login") return "/login";
  return "/";
};

const App = () => {
  const [user, setUser] = useState<User | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [showLogin, setShowLogin] = useState(true);
  const [route, setRoute] = useState<AppRoute>(() =>
    normalizePath(window.location.pathname)
  );
  const [pendingMode, setPendingMode] = useState<"messenger" | "community">("messenger");

  const [socket, setSocket] = useState<Socket | null>(null);
  const [onlineIds, setOnlineIds] = useState<string[]>([]);
  const [activeCall, setActiveCall] = useState<ActiveCallState | null>(null);
  const [callMinimized, setCallMinimized] = useState(false);
  const [callSeconds, setCallSeconds] = useState(0);

  const navigate = (nextRoute: AppRoute) => {
    if (window.location.pathname !== nextRoute) {
      window.history.pushState({}, "", nextRoute);
    }
    setRoute(nextRoute);
  };

  useEffect(() => {
    const onPopState = () => {
      setRoute(normalizePath(window.location.pathname));
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    fetch(`${API_URL}/api/auth/me`, { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user) {
          setUser(data.user);
          if (window.location.pathname === "/login") {
            navigate("/messenger");
          }
        }
      })
      .finally(() => setCheckingAuth(false));
  }, []);

  useEffect(() => {
    if (!user) {
      setSocket(null);
      return;
    }

    const s = io(`${API_URL}`, { withCredentials: true });
    setSocket(s);

    s.emit("user_online", user.id);

    s.on("online_users", (ids: string[]) => {
      setOnlineIds(ids);
    });

    s.on("incoming_call", (data: IncomingCallData) => {
      setActiveCall({
        peer: { id: data.fromUserId, username: data.fromName },
        isVideo: data.isVideo,
        offer: data.offer,
      });
    });

    return () => {
      s.disconnect();
    };
  }, [user?.id]);

  const handleLogout = async () => {
    await fetch(`${API_URL}/api/auth/logout`, {
      method: "POST",
      credentials: "include",
    });
    localStorage.removeItem("token");
    setUser(null);
    setActiveCall(null);
    setCallMinimized(false);
    navigate("/");
  };

  if (checkingAuth) {
    return <div className="min-h-screen bg-gray-900" />;
  }

  return (
    <>
      {route === "/" ? (
        <HomePage
          user={user}
          onOpenAuth={() => navigate("/login")}
          onSelectMode={(mode) => {
            setPendingMode(mode);
            if (!user) {
              navigate("/login");
            } else {
              navigate(mode === "community" ? "/lounge" : "/messenger");
            }
          }}
        />
      ) : !user ? (
        <main className="content min-h-screen flex flex-col justify-center items-center bg-gray-900 relative overflow-hidden p-4">
          <button
            type="button"
            onClick={() => navigate("/")}
            className="absolute top-5 left-5 text-sm text-gray-400 hover:text-white cursor-pointer"
          >
            ← Back to Home
          </button>

          {showLogin ? (
            <LoginForm
              onSuccess={(loggedUser) => {
                setUser(loggedUser);
                navigate(pendingMode === "community" ? "/lounge" : "/messenger");
              }}
              onSwitchToRegister={() => setShowLogin(false)}
            />
          ) : (
            <RegisterForm
              onSuccess={(createdUser) => {
                setUser(createdUser);
                navigate(pendingMode === "community" ? "/lounge" : "/messenger");
              }}
              onSwitchToLogin={() => setShowLogin(true)}
            />
          )}
        </main>
      ) : (
        <FeedPage
          user={user}
          socket={socket}
          onlineIds={onlineIds}
          onStartCall={setActiveCall}
          onLogout={handleLogout}
          activeCall={activeCall}
          callMinimized={callMinimized}
          callSeconds={callSeconds}
          onExpandCall={() => setCallMinimized(false)}
          mode={route === "/lounge" ? "community" : "messenger"}
          onGoHome={() => navigate("/")}
          
        />
      )}

      {user && activeCall && socket && (
        <CallModal
          socket={socket}
          currentUser={user}
          peerUser={activeCall.peer}
          isVideo={activeCall.isVideo}
          incomingOffer={activeCall.offer}
          minimized={callMinimized}
          onMinimize={() => setCallMinimized(true)}
          onSecondsChange={setCallSeconds}
          onClose={() => {
            setActiveCall(null)
            setCallMinimized(false)
            setCallSeconds(0)
          }}
        />
      )}
    </>
  );
};

export default App;

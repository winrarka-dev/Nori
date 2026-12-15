import { useEffect, useRef, useState } from "react";
import type { Socket } from "socket.io-client";
import { startCallSound } from "../../utils/ringtone";

export interface IncomingCallData {
  fromUserId: string;
  fromName: string;
  offer: RTCSessionDescriptionInit;
  isVideo: boolean;
}

interface CallModalProps {
  socket: Socket;
  currentUser: { id: string; username: string };
  peerUser: { id: string; username: string };
  isVideo: boolean;
  incomingOffer?: RTCSessionDescriptionInit | null;
  onClose: () => void;
}

const TURN_USERNAME = import.meta.env.VITE_TURN_USERNAME || "";
const TURN_CREDENTIAL = import.meta.env.VITE_TURN_CREDENTIAL || "";

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    {
      urls: "stun:stun.relay.metered.ca:80",
    },
    ...(TURN_USERNAME && TURN_CREDENTIAL
      ? [
          {
            urls: "turn:europe.relay.metered.ca:80",
            username: TURN_USERNAME,
            credential: TURN_CREDENTIAL,
          },
          {
            urls: "turn:europe.relay.metered.ca:80?transport=tcp",
            username: TURN_USERNAME,
            credential: TURN_CREDENTIAL,
          },
          {
            urls: "turn:europe.relay.metered.ca:443",
            username: TURN_USERNAME,
            credential: TURN_CREDENTIAL,
          },
          {
            urls: "turns:europe.relay.metered.ca:443?transport=tcp",
            username: TURN_USERNAME,
            credential: TURN_CREDENTIAL,
          },
        ]
      : []),
  ],
};

export const CallModal = ({
  socket,
  currentUser,
  peerUser,
  isVideo,
  incomingOffer,
  onClose,
}: CallModalProps) => {
  const [status, setStatus] = useState(
    incomingOffer ? "Incoming call..." : "Calling..."
  );
  const [accepted, setAccepted] = useState(!incomingOffer);
  const [micMuted, setMicMuted] = useState(false);
  const [camOff, setCamOff] = useState(!isVideo);
  const [callSeconds, setCallSeconds] = useState(0);
  const [minimized, setMinimized] = useState(false);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);

  const cleanup = () => {
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    pcRef.current?.close();
    pcRef.current = null;
  };

  const hangUp = (notifyPeer = true) => {
    if (notifyPeer && peerUser?.id) {
      socket?.emit("end_call", { toUserId: peerUser.id });
    }
    cleanup();
    onClose();
  };

  const setupPeerConnection = async () => {
    pendingCandidatesRef.current = [];
    let stream: MediaStream | null = null;

    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: isVideo,
      });
    } catch {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch (err) {
        console.warn("Микрофон/камера недоступны:", err);
      }
    }

    localStreamRef.current = stream;
    if (localVideoRef.current && stream) {
      localVideoRef.current.srcObject = stream;
    }

    const pc = new RTCPeerConnection(ICE_SERVERS);
    pcRef.current = pc;

    if (stream) {
      stream.getTracks().forEach((track) => pc.addTrack(track, stream!));
    }

    pc.ontrack = (event) => {
      const remoteStream = event.streams[0] || new MediaStream([event.track]);
      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = remoteStream;
      }
      if (remoteAudioRef.current) {
        remoteAudioRef.current.srcObject = remoteStream;
        remoteAudioRef.current.play().catch(() => {});
      }
    };

    pc.oniceconnectionstatechange = () => {
      if (pc.iceConnectionState === "failed") {
        setStatus("Ошибка TURN (проверь консоль F12)");
      }
    };

    pc.onicecandidate = (event) => {
      if (event.candidate && peerUser?.id) {
        socket.emit("ice_candidate", {
          toUserId: peerUser.id,
          candidate: event.candidate,
        });
      }
    };

    return pc;
  };

  useEffect(() => {
    const queuedLocalCandidates: RTCIceCandidateInit[] = [];
    let isAnswered = false;

    const onCallAnswered = async ({
      answer,
    }: {
      answer: RTCSessionDescriptionInit;
    }) => {
      const pc = pcRef.current;
      if (!pc) return;
      isAnswered = true;
      await pc.setRemoteDescription(new RTCSessionDescription(answer));
      for (const cand of queuedLocalCandidates) {
        socket.emit("ice_candidate", {
          toUserId: peerUser.id,
          candidate: cand,
        });
      }
      queuedLocalCandidates.length = 0;

      for (const cand of pendingCandidatesRef.current) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(cand));
        } catch {}
      }
      pendingCandidatesRef.current = [];
      setStatus("Connected");
    };

    const onIceCandidate = async ({
      candidate,
    }: {
      candidate: RTCIceCandidateInit;
    }) => {
      const pc = pcRef.current;
      if (pc && pc.remoteDescription) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch {}
      } else {
        pendingCandidatesRef.current.push(candidate);
      }
    };

    const onCallEnded = () => {
      cleanup();
      onClose();
    };

    socket.on("call_answered", onCallAnswered);
    socket.on("ice_candidate", onIceCandidate);
    socket.on("call_ended", onCallEnded);

    if (!incomingOffer) {
      (async () => {
        try {
          const pc = await setupPeerConnection();
          pc.onicecandidate = (event) => {
            if (event.candidate) {
              if (isAnswered) {
                socket.emit("ice_candidate", {
                  toUserId: peerUser.id,
                  candidate: event.candidate,
                });
              } else {
                queuedLocalCandidates.push(event.candidate);
              }
            }
          };
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          socket.emit("call_user", {
            toUserId: peerUser.id,
            fromUserId: currentUser.id,
            fromName: currentUser.username,
            offer,
            isVideo,
          });
        } catch (err) {
          alert(
            "Ошибка вызова: " +
              (err instanceof Error ? err.message : String(err))
          );
          hangUp(false);
        }
      })();
    }

    return () => {
      socket.off("call_answered", onCallAnswered);
      socket.off("ice_candidate", onIceCandidate);
      socket.off("call_ended", onCallEnded);
      cleanup();
    };
  }, []);

  useEffect(() => {
    if (incomingOffer && accepted) return;
    if (!incomingOffer && status === "Connected") return;
    const stopSound = startCallSound(incomingOffer ? "incoming" : "outgoing");
    return () => stopSound();
  }, [status, accepted, incomingOffer]);

  useEffect(() => {
    if (status !== "Connected") {
      setCallSeconds(0);
      return;
    }
    const interval = window.setInterval(() => {
      setCallSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [status]);

  const acceptCall = async () => {
    if (!incomingOffer) return;
    try {
      setAccepted(true);
      setStatus("Connecting...");
      const queuedAnswerCandidates: RTCIceCandidateInit[] = [];
      let isAnswerSent = false;

      const pc = await setupPeerConnection();
      pc.onicecandidate = (event) => {
        if (event.candidate) {
          if (isAnswerSent) {
            socket.emit("ice_candidate", {
              toUserId: peerUser.id,
              candidate: event.candidate,
            });
          } else {
            queuedAnswerCandidates.push(event.candidate);
          }
        }
      };

      await pc.setRemoteDescription(new RTCSessionDescription(incomingOffer));
      for (const cand of pendingCandidatesRef.current) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(cand));
        } catch {}
      }
      pendingCandidatesRef.current = [];

      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      socket.emit("answer_call", {
        toUserId: peerUser.id,
        answer,
      });
      isAnswerSent = true;

      for (const cand of queuedAnswerCandidates) {
        socket.emit("ice_candidate", {
          toUserId: peerUser.id,
          candidate: cand,
        });
      }
      queuedAnswerCandidates.length = 0;

      setStatus("Connected");
    } catch (err) {
      alert(
        "Не удалось принять звонок: " +
          (err instanceof Error ? err.message : String(err))
      );
      hangUp(true);
    }
  };

  const toggleMic = () => {
    const track = localStreamRef.current?.getAudioTracks()[0];
    if (track) {
      track.enabled = !track.enabled;
      setMicMuted(!track.enabled);
    }
  };

  const toggleCam = () => {
    const track = localStreamRef.current?.getVideoTracks()[0];
    if (track) {
      track.enabled = !track.enabled;
      setCamOff(!track.enabled);
    }
  };

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60).toString().padStart(2, "0");
    const s = (sec % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  const peerName = peerUser?.username || "User";
  const isRinging =
    status === "Incoming call..." ||
    status === "Calling..." ||
    status === "Connecting...";

  if (minimized) {
    return (
      <>
        <audio ref={remoteAudioRef} autoPlay />
        <div
          onClick={() => setMinimized(false)}
          className="fixed top-3 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-xl bg-gray-900/95 backdrop-blur-md border border-indigo-500/40 rounded-2xl px-4 py-2.5 shadow-2xl flex items-center justify-between gap-3 cursor-pointer hover:border-indigo-400 transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            <div className="w-8 h-8 rounded-full bg-linear-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-xs font-bold uppercase text-white shrink-0">
              {peerName[0]}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-white truncate">{peerName}</p>
              <p className="text-[11px] text-emerald-400 font-mono">
                {status === "Connected" ? formatDuration(callSeconds) : status}
              </p>
            </div>
          </div>

          <div
            onClick={(e) => e.stopPropagation()}
            className="flex items-center gap-2 shrink-0"
          >
            <button
              type="button"
              onClick={toggleMic}
              title={micMuted ? "Unmute" : "Mute"}
              className={`w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer transition-colors ${
                micMuted
                  ? "bg-red-600 text-white"
                  : "bg-gray-800 hover:bg-gray-700 text-gray-200"
              }`}
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                <line x1="12" x2="12" y1="19" y2="22" />
              </svg>
            </button>

            <button
              type="button"
              onClick={() => setMinimized(false)}
              title="Expand call"
              className="px-3 h-9 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white cursor-pointer transition-colors"
            >
              Open
            </button>

            <button
              type="button"
              onClick={() => hangUp(true)}
              title="End Call"
              className="w-9 h-9 rounded-xl bg-red-600 hover:bg-red-500 text-white flex items-center justify-center cursor-pointer transition-colors"
            >
              <svg className="w-4 h-4 rotate-135" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
              </svg>
            </button>
          </div>
        </div>
      </>
    );
  }
  return (
    <div
      onClick={() => setMinimized(false)}
      className="fixed top-0.5 left-1/2 md:left-[calc(50%+160px)] -translate-x-1/2 z-50 h-11 w-[90%] max-w-md bg-gray-900/95 backdrop-blur-md border-b border-x border-indigo-500/30 rounded-b-2xl px-3.5 shadow-xl flex items-center justify-between gap-2.5 cursor-pointer hover:border-indigo-400/60 transition-all"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative overflow-hidden w-full cursor-default ${
          isVideo ? "max-w-3xl" : "max-w-md"
        } bg-gray-900/95 border border-gray-800 rounded-3xl p-9 text-gray-100 flex flex-col items-center gap-6 shadow-2xl transition-all`}
      >
        <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-64 h-64 rounded-full bg-indigo-500/20 blur-3xl" />

        <audio ref={remoteAudioRef} autoPlay />
        {isVideo ? (
          <>
            <div className="relative z-10 w-full flex items-center justify-between">
              <div>
                <p className="text-base font-bold text-white">{peerName}</p>
                <p className="text-xs font-medium text-indigo-400">
                  {status === "Connected" ? formatDuration(callSeconds) : status}
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-gray-800 text-[11px] font-semibold text-gray-300">
                Video Call
              </span>
            </div>

            <div className="relative z-10 w-full aspect-video bg-gray-950 rounded-2xl overflow-hidden border border-gray-800 shadow-inner">
              <video
                ref={remoteVideoRef}
                autoPlay
                playsInline
                className="w-full h-full object-cover"
              />
              <video
                ref={localVideoRef}
                autoPlay
                muted
                playsInline
                className="absolute bottom-3 right-3 w-32 h-22 rounded-xl object-cover border-2 border-gray-700 bg-gray-900 shadow-lg"
              />
            </div>
          </>
        ) : (
          <div className="relative z-10 flex flex-col items-center text-center pt-2">
            <div className="relative flex items-center justify-center mb-5">
              {isRinging && (
                <span className="absolute w-24 h-24 rounded-full bg-indigo-500/30 animate-ping" />
              )}
              <div
                className={`relative w-24 h-24 rounded-full bg-linear-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-3xl font-bold uppercase text-white shadow-lg border-2 ${
                  status === "Connected"
                    ? "border-emerald-400"
                    : "border-indigo-400/50"
                }`}
              >
                {peerName[0]}
              </div>
            </div>

            <p className="text-xl font-bold text-white">{peerName}</p>
            <p
              className={`text-xs font-medium mt-1 px-3 py-1 rounded-full ${
                status === "Connected"
                  ? "bg-emerald-500/15 text-emerald-400 font-mono"
                  : "bg-indigo-500/15 text-indigo-300"
              }`}
            >
              {status === "Connected" ? formatDuration(callSeconds) : status}
            </p>
          </div>
        )}

        {!accepted && incomingOffer ? (
          <div className="relative z-10 flex items-center gap-6 pt-1">
            <div className="flex flex-col items-center gap-1.5">
              <button
                type="button"
                onClick={acceptCall}
                title="Accept"
                className="w-14 h-14 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center cursor-pointer shadow-lg shadow-emerald-600/25 transition-transform hover:scale-105"
              >
                <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                </svg>
              </button>
              <span className="text-[11px] text-gray-400">Accept</span>
            </div>

            <div className="flex flex-col items-center gap-1.5">
              <button
                type="button"
                onClick={() => hangUp(true)}
                title="Decline"
                className="w-14 h-14 rounded-full bg-red-600 hover:bg-red-500 text-white flex items-center justify-center cursor-pointer shadow-lg shadow-red-600/25 transition-transform hover:scale-105"
              >
                <svg className="w-6 h-6 rotate-135" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                </svg>
              </button>
              <span className="text-[11px] text-gray-400">Decline</span>
            </div>
          </div>
        ) : (
          <div className="relative z-10 flex items-center gap-4 pt-1">
            <button
              type="button"
              onClick={toggleMic}
              title={micMuted ? "Unmute" : "Mute"}
              className={`w-12 h-12 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                micMuted
                  ? "bg-red-600 text-white"
                  : "bg-gray-800 hover:bg-gray-700 text-gray-200"
              }`}
            >
              {micMuted ? (
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="2" x2="22" y1="2" y2="22" />
                  <path d="M18.89 13.23A7.12 7.12 0 0 0 19 12v-2" />
                  <path d="M5 10v2a7 7 0 0 0 12 5" />
                  <path d="M15 9.34V5a3 3 0 0 0-5.68-1.33" />
                  <path d="M9 9v3a3 3 0 0 0 5.12 2.12" />
                  <line x1="12" x2="12" y1="19" y2="22" />
                </svg>
              ) : (
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                  <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                  <line x1="12" x2="12" y1="19" y2="22" />
                </svg>
              )}
            </button>

            {isVideo && (
              <button
                type="button"
                onClick={toggleCam}
                title={camOff ? "Turn Camera On" : "Turn Camera Off"}
                className={`w-12 h-12 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                  camOff
                    ? "bg-red-600 text-white"
                    : "bg-gray-800 hover:bg-gray-700 text-gray-200"
                }`}
              >
                {camOff ? (
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M10.66 6H14a2 2 0 0 1 2 2v2.5l5.248-3.062A.5.5 0 0 1 22 7.87v8.196" />
                    <path d="M16 16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h2" />
                    <line x1="2" x2="22" y1="2" y2="22" />
                  </svg>
                ) : (
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m22 8-6 4 6 4V8Z" />
                    <rect width="14" height="12" x="2" y="6" rx="2" ry="2" />
                  </svg>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => hangUp(true)}
              title="End Call"
              className="w-14 h-12 rounded-full bg-red-600 hover:bg-red-500 text-white flex items-center justify-center cursor-pointer shadow-lg shadow-red-600/25 transition-colors"
            >
              <svg className="w-6 h-6 rotate-135" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
              </svg>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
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
}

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

    const onCallAnswered = async ({ answer }: { answer: RTCSessionDescriptionInit }) => {
      const pc = pcRef.current;
      if (!pc) return;
      isAnswered = true;
      await pc.setRemoteDescription(new RTCSessionDescription(answer));
      for (const cand of queuedLocalCandidates) {
        socket.emit("ice_candidate", { toUserId: peerUser.id, candidate: cand });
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

    const onIceCandidate = async ({ candidate }: { candidate: RTCIceCandidateInit }) => {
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
                socket.emit("ice_candidate", { toUserId: peerUser.id, candidate: event.candidate });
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
          alert("Ошибка вызова: " + (err instanceof Error ? err.message : String(err)));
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
            socket.emit("ice_candidate", { toUserId: peerUser.id, candidate: event.candidate });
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
        socket.emit("ice_candidate", { toUserId: peerUser.id, candidate: cand });
      }
      queuedAnswerCandidates.length = 0;

      setStatus("Connected");
    } catch (err) {
      alert("Не удалось принять звонок: " + (err instanceof Error ? err.message : String(err)));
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

  const peerName = peerUser?.username || "User";

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-gray-900 border border-gray-800 rounded-3xl p-6 text-gray-100 flex flex-col items-center gap-5 shadow-2xl">
        <div className="text-center">
          <p className="text-lg font-bold text-white">{peerName}</p>
          <p className="text-xs text-indigo-400 mt-0.5">{status}</p>
        </div>

        <div className="relative w-full aspect-video bg-gray-800 rounded-2xl overflow-hidden flex items-center justify-center">
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            muted
            className={`w-full h-full object-cover ${isVideo ? "" : "hidden"}`}
          />
          <audio ref={remoteAudioRef} autoPlay />

          {!isVideo && (
            <div className="w-20 h-20 rounded-full bg-indigo-600 flex items-center justify-center text-3xl font-bold uppercase text-white">
              {peerName[0]}
            </div>
          )}

          {isVideo && (
            <video
              ref={localVideoRef}
              autoPlay
              muted
              playsInline
              className="absolute bottom-3 right-3 w-28 h-20 rounded-xl object-cover border-2 border-gray-700 bg-gray-900"
            />
          )}
        </div>

        {!accepted && incomingOffer ? (
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={acceptCall}
              className="px-6 py-3 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white font-semibold cursor-pointer transition-colors"
            >
              Accept
            </button>
            <button
              type="button"
              onClick={() => hangUp(true)}
              className="px-6 py-3 rounded-full bg-red-600 hover:bg-red-500 text-white font-semibold cursor-pointer transition-colors"
            >
              Decline
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleMic}
             className={`px-4 py-2.5 rounded-full text-sm font-medium cursor-pointer transition-colors ${
                micMuted ? "bg-red-600 text-white" : "bg-gray-800 hover:bg-gray-700 text-gray-200"
              }`}
            >
              {micMuted ? "Mic Off" : "Mic On"}
            </button>

            {isVideo && (
              <button
                type="button"
                onClick={toggleCam}
                className={`px-4 py-2.5 rounded-full text-sm font-medium cursor-pointer transition-colors ${
                  camOff ? "bg-red-600 text-white" : "bg-gray-800 hover:bg-gray-700 text-gray-200"
                }`}
              >
                {camOff ? "Cam Off" : "Cam On"}
              </button>
            )}

            <button
              type="button"
              onClick={() => hangUp(true)}
              className="px-6 py-2.5 rounded-full bg-red-600 hover:bg-red-500 text-white font-semibold cursor-pointer transition-colors"
            >
              End Call
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
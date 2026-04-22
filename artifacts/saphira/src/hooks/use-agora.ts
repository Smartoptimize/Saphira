import { useState, useRef, useCallback, useEffect } from "react";
import AgoraRTC, {
  type IAgoraRTCClient,
  type IMicrophoneAudioTrack,
  type IRemoteAudioTrack,
} from "agora-rtc-sdk-ng";

AgoraRTC.setLogLevel(0);

export type AgoraState = "idle" | "connecting" | "connected" | "error";

export interface TranscriptMessage {
  role: "user" | "assistant";
  content: string;
  isFinal: boolean;
}

interface UseAgoraOptions {
  onAgentSpeakingChange?: (isSpeaking: boolean) => void;
  onAgentVolumeChange?: (volume: number) => void;
  onTranscriptUpdate?: (msg: TranscriptMessage) => void;
}

export function useAgora(options: UseAgoraOptions = {}) {
  const [state, setState] = useState<AgoraState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(false);

  const clientRef = useRef<IAgoraRTCClient | null>(null);
  const localTrackRef = useRef<IMicrophoneAudioTrack | null>(null);
  const remoteTrackRef = useRef<IRemoteAudioTrack | null>(null);
  const volumeIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const join = useCallback(async (appId: string, channelName: string, token: string, uid: number) => {
    try {
      setState("connecting");
      setError(null);

      (AgoraRTC as unknown as { setParameter: (k: string, v: number) => void }).setParameter("AUDIO_VOLUME_INDICATION_INTERVAL", 200);
      const client = AgoraRTC.createClient({ mode: "rtc", codec: "vp8" });
      clientRef.current = client;

      client.on("user-published", async (user, mediaType) => {
        console.log("[Agora] user-published", user.uid, mediaType);
        try {
          await client.subscribe(user, mediaType);
          if (mediaType === "audio") {
            const remoteAudioTrack = user.audioTrack;
            if (remoteAudioTrack) {
              console.log("[Agora] Playing remote audio track from uid:", user.uid);
              remoteTrackRef.current = remoteAudioTrack;
              remoteAudioTrack.play();
            }
          }
        } catch (subErr) {
          console.error("[Agora] Subscribe error:", subErr);
        }
      });

      client.on("user-unpublished", (user, mediaType) => {
        console.log("[Agora] user-unpublished", user.uid, mediaType);
        if (mediaType === "audio") {
          remoteTrackRef.current = null;
          optionsRef.current.onAgentSpeakingChange?.(false);
        }
      });

      client.on("user-joined", (user) => {
        console.log("[Agora] user-joined", user.uid);
      });

      client.on("user-left", (user, reason) => {
        console.log("[Agora] user-left", user.uid, reason);
        if (remoteTrackRef.current) {
          remoteTrackRef.current = null;
          optionsRef.current.onAgentSpeakingChange?.(false);
          optionsRef.current.onAgentVolumeChange?.(0);
        }
      });

      client.on("user-info-updated", (uid, msg) => {
        console.log("[Agora] user-info-updated", uid, msg);
      });

      client.on("stream-message", (_uid: number, data: Uint8Array) => {
        try {
          const text = new TextDecoder().decode(data);
          const parsed = JSON.parse(text);

          if (parsed.type === "transcribe" || parsed.type === "user_transcription") {
            optionsRef.current.onTranscriptUpdate?.({
              role: "user",
              content: parsed.text || parsed.content || "",
              isFinal: parsed.is_final !== false && parsed.final !== false,
            });
          } else if (parsed.type === "assistant_response" || parsed.type === "assistant_transcription") {
            optionsRef.current.onTranscriptUpdate?.({
              role: "assistant",
              content: parsed.text || parsed.content || "",
              isFinal: parsed.is_final !== false && parsed.final !== false,
            });
          }
        } catch {
          // not JSON or unrecognized format
        }
      });

      client.on("exception", (evt) => {
        console.warn("[Agora] exception event:", evt.code, evt.msg);
      });

      client.on("connection-state-change", (curState, prevState) => {
        console.log("[Agora] connection-state-change:", prevState, "->", curState);
      });

      await client.join(appId, channelName, token, uid);
      console.log("[Agora] Joined channel successfully, uid:", uid);

      const localAudioTrack = await AgoraRTC.createMicrophoneAudioTrack({
        encoderConfig: "speech_standard",
      });
      localTrackRef.current = localAudioTrack;
      await client.publish([localAudioTrack]);
      console.log("[Agora] Published local audio track");

      volumeIntervalRef.current = setInterval(() => {
        if (remoteTrackRef.current) {
          const vol = remoteTrackRef.current.getVolumeLevel();
          optionsRef.current.onAgentVolumeChange?.(vol);
          optionsRef.current.onAgentSpeakingChange?.(vol > 0.05);
        } else {
          optionsRef.current.onAgentVolumeChange?.(0);
          optionsRef.current.onAgentSpeakingChange?.(false);
        }
      }, 100);

      setState("connected");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to join channel";
      setError(message);
      setState("error");
      console.error("Agora join error:", err);
      throw err;
    }
  }, []);

  const leave = useCallback(async () => {
    if (volumeIntervalRef.current) {
      clearInterval(volumeIntervalRef.current);
      volumeIntervalRef.current = null;
    }

    if (localTrackRef.current) {
      localTrackRef.current.close();
      localTrackRef.current = null;
    }

    if (remoteTrackRef.current) {
      remoteTrackRef.current = null;
    }

    if (clientRef.current) {
      await clientRef.current.leave();
      clientRef.current = null;
    }

    setState("idle");
    setError(null);
    setIsMuted(false);
  }, []);

  const toggleMute = useCallback(() => {
    if (localTrackRef.current) {
      const newMuted = !isMuted;
      localTrackRef.current.setEnabled(!newMuted);
      setIsMuted(newMuted);
    }
  }, [isMuted]);

  useEffect(() => {
    return () => {
      if (volumeIntervalRef.current) clearInterval(volumeIntervalRef.current);
      localTrackRef.current?.close();
      clientRef.current?.leave();
    };
  }, []);

  return {
    state,
    error,
    isMuted,
    join,
    leave,
    toggleMute,
  };
}

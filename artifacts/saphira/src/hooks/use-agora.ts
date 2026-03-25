import { useState, useRef, useCallback, useEffect } from "react";
import AgoraRTC, {
  type IAgoraRTCClient,
  type IMicrophoneAudioTrack,
  type IRemoteAudioTrack,
} from "agora-rtc-sdk-ng";

export type AgoraState = "idle" | "connecting" | "connected" | "error";

interface UseAgoraOptions {
  onAgentSpeakingChange?: (isSpeaking: boolean) => void;
  onAgentVolumeChange?: (volume: number) => void;
}

export function useAgora(options: UseAgoraOptions = {}) {
  const [state, setState] = useState<AgoraState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(false);

  const clientRef = useRef<IAgoraRTCClient | null>(null);
  const localTrackRef = useRef<IMicrophoneAudioTrack | null>(null);
  const remoteTrackRef = useRef<IRemoteAudioTrack | null>(null);
  const volumeIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const join = useCallback(async (appId: string, channelName: string, token: string, uid: number) => {
    try {
      setState("connecting");
      setError(null);

      const client = AgoraRTC.createClient({ mode: "rtc", codec: "vp8" });
      clientRef.current = client;

      client.on("user-published", async (user, mediaType) => {
        await client.subscribe(user, mediaType);
        if (mediaType === "audio") {
          const remoteAudioTrack = user.audioTrack;
          if (remoteAudioTrack) {
            remoteTrackRef.current = remoteAudioTrack;
            remoteAudioTrack.play();
          }
        }
      });

      client.on("user-unpublished", (user, mediaType) => {
        if (mediaType === "audio") {
          remoteTrackRef.current = null;
          options.onAgentSpeakingChange?.(false);
        }
      });

      await client.join(appId, channelName, token, uid);

      const localAudioTrack = await AgoraRTC.createMicrophoneAudioTrack({
        encoderConfig: "speech_standard",
      });
      localTrackRef.current = localAudioTrack;
      await client.publish([localAudioTrack]);

      volumeIntervalRef.current = setInterval(() => {
        if (remoteTrackRef.current) {
          const vol = remoteTrackRef.current.getVolumeLevel();
          options.onAgentVolumeChange?.(vol);
          options.onAgentSpeakingChange?.(vol > 0.05);
        } else {
          options.onAgentVolumeChange?.(0);
          options.onAgentSpeakingChange?.(false);
        }
      }, 100);

      setState("connected");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to join channel";
      setError(message);
      setState("error");
      console.error("Agora join error:", err);
    }
  }, [options]);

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

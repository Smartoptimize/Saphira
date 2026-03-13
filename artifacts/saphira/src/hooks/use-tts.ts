import { useState, useCallback, useRef } from 'react';
import { decodePCM16ToFloat32, createAudioPlaybackContext } from '@workspace/integrations-openai-ai-react';

export function useTTS() {
  const [isPlaying, setIsPlaying] = useState(false);
  const playbackRef = useRef<{ context: AudioContext; workletNode: AudioWorkletNode } | null>(null);

  const speak = useCallback(async (text: string) => {
    if (isPlaying) return;
    setIsPlaying(true);

    try {
      const res = await fetch('/api/openai/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });

      if (!res.ok) {
        setIsPlaying(false);
        return;
      }

      const workletPath = `${import.meta.env.BASE_URL}audio-playback-worklet.js`;

      if (!playbackRef.current) {
        const ctx = new AudioContext({ sampleRate: 24000 });
        await ctx.audioWorklet.addModule(workletPath);
        const workletNode = new AudioWorkletNode(ctx, 'audio-playback-processor');
        workletNode.connect(ctx.destination);
        playbackRef.current = { context: ctx, workletNode };
      }

      const { context, workletNode } = playbackRef.current;
      if (context.state === 'suspended') await context.resume();

      const reader = res.body?.getReader();
      const decoder = new TextDecoder();

      if (reader) {
        let buffer = '';
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              const dataStr = line.slice(6).trim();
              if (!dataStr) continue;
              try {
                const data = JSON.parse(dataStr);
                if (data.done) break;
                if (data.type === 'audio' && data.data) {
                  const float32 = decodePCM16ToFloat32(data.data);
                  workletNode.port.postMessage({ type: 'audio', samples: float32 });
                }
              } catch {}
            }
          }
        }
      }
    } catch (err) {
      console.error('TTS error:', err);
    } finally {
      setTimeout(() => setIsPlaying(false), 500);
    }
  }, [isPlaying]);

  return { speak, isPlaying };
}

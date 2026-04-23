import { describe, it, expect, vi, afterEach } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { useChatStream } from "@/hooks/use-chat-stream";

function makeSseResponse(chunks: string[]) {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const c of chunks) controller.enqueue(encoder.encode(c));
      controller.close();
    },
  });
  return new Response(stream, { status: 200, headers: { "Content-Type": "text/event-stream" } });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("useChatStream SSE parser", () => {
  it("appends streamed content tokens onto the assistant message", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      makeSseResponse([
        'data: {"content":"Hello "}\n\n',
        'data: {"content":"there"}\n\n',
        'data: {"done":true}\n\n',
      ]),
    );

    const { result } = renderHook(() => useChatStream(7));

    await act(async () => {
      await result.current.sendMessage("hi");
    });

    expect(fetchSpy).toHaveBeenCalledWith(
      "/api/openai/conversations/7/messages",
      expect.objectContaining({ method: "POST" }),
    );

    await waitFor(() => expect(result.current.isStreaming).toBe(false));

    expect(result.current.messages).toEqual([
      { role: "user", content: "hi" },
      { role: "assistant", content: "Hello there" },
    ]);
    expect(result.current.error).toBeNull();
  });

  it("ignores malformed JSON lines without crashing", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      makeSseResponse([
        'data: not-json\n\n',
        'data: {"content":"ok"}\n\n',
      ]),
    );
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const { result } = renderHook(() => useChatStream(1));
    await act(async () => {
      await result.current.sendMessage("hi");
    });

    await waitFor(() => expect(result.current.isStreaming).toBe(false));
    expect(result.current.messages[1].content).toBe("ok");
    expect(warn).toHaveBeenCalled();
  });

  it("captures errors when the request fails", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("nope", { status: 500 }),
    );

    const { result } = renderHook(() => useChatStream(1));
    await act(async () => {
      await result.current.sendMessage("hi");
    });
    await waitFor(() => expect(result.current.error).toBe("Failed to send message"));
  });

  it("is a no-op when conversation id is null", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const { result } = renderHook(() => useChatStream(null));
    await act(async () => {
      await result.current.sendMessage("hi");
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

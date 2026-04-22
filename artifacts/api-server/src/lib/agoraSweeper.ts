interface AgentLike {
  agentId: string;
  channelName: string;
  userId: string;
  lastActivity: number;
}

const STALE_MS = 10 * 60 * 1000;
const SWEEP_INTERVAL_MS = 60 * 1000;

export function startAgoraSweeper(
  store: Map<number, AgentLike>,
  stopFn: (agentId: string) => Promise<void>,
): NodeJS.Timeout {
  const handle = setInterval(async () => {
    const now = Date.now();
    for (const [convId, session] of store.entries()) {
      if (now - session.lastActivity > STALE_MS) {
        console.log(`[AgoraSweeper] Stopping stale agent for conversation ${convId} (idle ${Math.round((now - session.lastActivity) / 1000)}s)`);
        try {
          await stopFn(session.agentId);
        } catch (err) {
          console.warn(`[AgoraSweeper] Failed to stop agent ${session.agentId}:`, err);
        }
        store.delete(convId);
      }
    }
  }, SWEEP_INTERVAL_MS);
  if (typeof handle.unref === "function") handle.unref();
  return handle;
}

export function touchSession(store: Map<number, AgentLike>, conversationId: number): void {
  const session = store.get(conversationId);
  if (session) {
    session.lastActivity = Date.now();
  }
}

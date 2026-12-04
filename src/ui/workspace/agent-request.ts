/** Scroll geometry the page agent reports for a preview. */
export interface AgentMeasure {
  scrollHeight: number;
  clientHeight: number;
  scrollY: number;
  innerWidth: number;
  innerHeight: number;
}

interface PendingRequest {
  source: Window | null;
  resolve: (result: unknown) => void;
  timer: ReturnType<typeof setTimeout>;
}

const pending = new Map<string, PendingRequest>();
let listening = false;

function ensureListener() {
  if (listening) return;
  listening = true;
  window.addEventListener('message', (event: MessageEvent) => {
    const data = event.data as { type?: string; requestId?: string; result?: unknown } | null;
    if (!data || data.type !== 'vg/agent-reply' || typeof data.requestId !== 'string') return;
    const request = pending.get(data.requestId);
    // A reply counts only when it comes from the frame that was asked, so one preview cannot answer for another.
    if (!request || event.source !== request.source) return;
    clearTimeout(request.timer);
    pending.delete(data.requestId);
    request.resolve(data.result);
  });
}

/** Sends a command to one preview's agent and resolves with its reply, or rejects after the timeout. */
export function requestAgent<T>(frame: HTMLIFrameElement, message: Record<string, unknown>, timeoutMs = 3000): Promise<T> {
  ensureListener();
  const target = frame.contentWindow;
  if (!target) return Promise.reject(new Error('PREVIEW_NOT_LOADED'));
  const requestId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(requestId);
      reject(new Error('AGENT_TIMEOUT'));
    }, timeoutMs);
    pending.set(requestId, { source: target, resolve: (result) => resolve(result as T), timer });
    target.postMessage({ type: 'vg/agent-do', requestId, ...message }, '*');
  });
}

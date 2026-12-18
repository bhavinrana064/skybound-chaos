import type { ConnectionState } from '../../shared/status.ts';
import type { ClientWsMessage, ServerWsMessage } from '../../shared/types.ts';

export type { ConnectionState };

const MAX_RECONNECT_ATTEMPTS = 5;

export interface SocketCallbacks {
  onState: (state: ConnectionState) => void;
  onMessage: (msg: ServerWsMessage) => void;
  onLatency: (rttMs: number) => void;
  onAuthenticated: () => void;
}

export class GameSocketClient {
  private ws: WebSocket | null = null;
  private token: string | null = null;
  private authed = false;
  private closedByClient = false;
  private reconnectAttempt = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private queue: ClientWsMessage[] = [];
  private readonly cb: SocketCallbacks;

  constructor(callbacks: SocketCallbacks) {
    this.cb = callbacks;
    window.addEventListener('offline', this.handleBrowserOffline);
    window.addEventListener('online', this.handleBrowserOnline);
  }

  private handleBrowserOffline = (): void => {
    this.authed = false;
    this.stopPing();
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.onclose = null;
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.cb.onState('disconnected');
  };

  private handleBrowserOnline = (): void => {
    if (this.closedByClient || !this.token) return;
    if (!this.ws && !this.authed) {
      this.reconnectAttempt = 0;
      this.open(true);
    }
  };

  public setTokenAndConnect(token: string): void {
    const changed = this.token !== token;
    this.token = token;
    this.closedByClient = false;
    this.reconnectAttempt = 0;
    if (this.ws && this.ws.readyState === WebSocket.OPEN && !changed && this.authed) {
      return;
    }
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.onclose = null;
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.authed = false;
    this.open(false);
  }

  public reconnectNow(): void {
    if (!this.token) return;
    this.closedByClient = false;
    this.reconnectAttempt = 0;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.onclose = null;
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.authed = false;
    this.open(true);
  }

  private getWsUrl(): string {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/ws`;
  }

  private open(isReconnect: boolean): void {
    if (this.closedByClient || !this.token) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.cb.onState('disconnected');
      return;
    }
    this.cb.onState(isReconnect ? 'reconnecting' : 'connecting');
    try {
      const ws = new WebSocket(this.getWsUrl());
      this.ws = ws;

      ws.onopen = () => {
        this.reconnectAttempt = 0;
        if (this.token) {
          ws.send(JSON.stringify({ type: 'auth', token: this.token }));
        }
      };

      ws.onmessage = (ev) => {
        if (typeof ev.data !== 'string') return;
        let msg: ServerWsMessage;
        try {
          msg = JSON.parse(ev.data) as ServerWsMessage;
        } catch {
          return;
        }
        if (msg.type === 'auth:ok') {
          this.authed = true;
          this.cb.onState('connected');
          this.startPing();
          this.flushQueue();
          this.cb.onAuthenticated();
        } else if (msg.type === 'latency_pong') {
          const rtt = Math.max(1, Math.round(performance.now() - msg.clientTime));
          this.cb.onLatency(rtt);
        } else {
          this.cb.onMessage(msg);
        }
      };

      ws.onclose = () => {
        this.authed = false;
        this.stopPing();
        this.ws = null;
        if (this.closedByClient) {
          this.cb.onState('disconnected');
          return;
        }
        this.scheduleReconnect();
      };

      ws.onerror = () => {
        // onclose handles backoff state transition
      };
    } catch {
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    if (this.closedByClient || this.reconnectTimer) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.cb.onState('disconnected');
      return;
    }
    if (this.reconnectAttempt >= MAX_RECONNECT_ATTEMPTS) {
      this.cb.onState('disconnected');
      return;
    }
    this.cb.onState('reconnecting');
    const delay = Math.min(8000, 600 * Math.pow(1.6, this.reconnectAttempt));
    this.reconnectAttempt += 1;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.open(true);
    }, delay);
  }

  private startPing(): void {
    this.stopPing();
    const sendPing = () => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN && this.authed) {
        this.ws.send(JSON.stringify({ type: 'latency_ping', clientTime: performance.now() }));
      }
    };
    sendPing();
    this.pingTimer = setInterval(sendPing, 3500);
  }

  private stopPing(): void {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private flushQueue(): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.authed) return;
    while (this.queue.length > 0) {
      const m = this.queue.shift()!;
      this.ws.send(JSON.stringify(m));
    }
  }

  public send(msg: ClientWsMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN && this.authed) {
      this.ws.send(JSON.stringify(msg));
      return;
    }
    // Never buffer stale high-frequency inputs while disconnected
    if (msg.type === 'input' || msg.type === 'latency_ping') return;
    if (this.queue.length > 10) this.queue.shift();
    this.queue.push(msg);
  }

  public disconnect(): void {
    this.closedByClient = true;
    this.authed = false;
    this.queue = [];
    this.stopPing();
    window.removeEventListener('offline', this.handleBrowserOffline);
    window.removeEventListener('online', this.handleBrowserOnline);
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.onclose = null;
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.cb.onState('disconnected');
  }
}

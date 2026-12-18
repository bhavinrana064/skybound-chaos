export type ConnectionState = 'connecting' | 'connected' | 'reconnecting' | 'disconnected';

export type StatusTone = 'ok' | 'warn' | 'muted' | 'danger';

export interface FormattedSessionStatus {
  modeLabel: 'Solo' | 'Online';
  statusLabel: string;
  combinedLabel: string;
  tone: StatusTone;
  isOfflineSolo: boolean;
}

/**
 * Formats the in-game session/connection badge without contradictory states.
 * Solo play displays strictly "Solo" or "Offline Solo" (never "Reconnecting").
 * Online play displays "Connecting", "Connected" (with optional RTT), "Reconnecting", or "Disconnected".
 */
export function formatSessionStatus(opts: {
  isSolo: boolean;
  connState: ConnectionState;
  rttMs: number | null;
  authenticated: boolean;
}): FormattedSessionStatus {
  const { isSolo, connState, rttMs, authenticated } = opts;

  if (isSolo) {
    const synced = connState === 'connected' && authenticated;
    if (synced) {
      return {
        modeLabel: 'Solo',
        statusLabel: 'Solo',
        combinedLabel: 'Solo',
        tone: 'ok',
        isOfflineSolo: false,
      };
    }
    return {
      modeLabel: 'Solo',
      statusLabel: 'Offline Solo',
      combinedLabel: 'Offline Solo',
      tone: 'muted',
      isOfflineSolo: true,
    };
  }

  switch (connState) {
    case 'connected': {
      const rttSuffix = rttMs !== null && Number.isFinite(rttMs) ? ` · ${Math.round(rttMs)} ms` : '';
      const statusLabel = `Connected${rttSuffix}`;
      return {
        modeLabel: 'Online',
        statusLabel,
        combinedLabel: `Online · ${statusLabel}`,
        tone: 'ok',
        isOfflineSolo: false,
      };
    }
    case 'connecting':
      return {
        modeLabel: 'Online',
        statusLabel: 'Connecting',
        combinedLabel: 'Online · Connecting',
        tone: 'warn',
        isOfflineSolo: false,
      };
    case 'reconnecting':
      return {
        modeLabel: 'Online',
        statusLabel: 'Reconnecting',
        combinedLabel: 'Online · Reconnecting',
        tone: 'warn',
        isOfflineSolo: false,
      };
    case 'disconnected':
    default:
      return {
        modeLabel: 'Online',
        statusLabel: 'Disconnected',
        combinedLabel: 'Online · Disconnected',
        tone: 'danger',
        isOfflineSolo: false,
      };
  }
}

export function formatOnlineStatus(
  connState: ConnectionState,
  rttMs: number | null,
): { label: string; tone: StatusTone } {
  switch (connState) {
    case 'connected':
      return {
        label: rttMs !== null && Number.isFinite(rttMs) ? `Connected · ${Math.round(rttMs)} ms` : 'Connected',
        tone: 'ok',
      };
    case 'connecting':
      return { label: 'Connecting', tone: 'warn' };
    case 'reconnecting':
      return { label: 'Reconnecting', tone: 'warn' };
    case 'disconnected':
    default:
      return { label: 'Disconnected', tone: 'danger' };
  }
}

export function formatCheckpointCounter(activeIndex: number, totalCheckpoints: number): string {
  const total = Math.max(0, Math.floor(totalCheckpoints));
  const current = Math.max(0, Math.min(total, Math.floor(activeIndex)));
  return `Checkpoint ${current}/${total}`;
}

/**
 * Browser Fullscreen API helper with webkit fallbacks and friendly error handling.
 * Accepts injectable document/element interfaces so all branches are unit-testable.
 */

export interface FullscreenElementLike {
  requestFullscreen?: () => Promise<void> | void;
  webkitRequestFullscreen?: () => Promise<void> | void;
}

export interface FullscreenDocumentLike {
  fullscreenElement?: Element | null;
  webkitFullscreenElement?: Element | null;
  fullscreenEnabled?: boolean;
  webkitFullscreenEnabled?: boolean;
  exitFullscreen?: () => Promise<void> | void;
  webkitExitFullscreen?: () => Promise<void> | void;
  addEventListener: (type: string, listener: EventListenerOrEventListenerObject) => void;
  removeEventListener: (type: string, listener: EventListenerOrEventListenerObject) => void;
}

export type FullscreenFailureReason = 'unsupported' | 'denied' | 'failed';

export type FullscreenResult =
  | { ok: true; active: boolean }
  | { ok: false; reason: FullscreenFailureReason; message: string };

export const FULLSCREEN_MESSAGES = {
  unsupported: "Full screen isn't supported in this browser. You can keep playing in windowed mode.",
  denied: "Full screen was blocked by the browser or permissions. Try clicking the button again.",
  failed: "Couldn't switch full-screen mode. Continuing in windowed mode.",
} as const;

export function getFullscreenElement(doc: FullscreenDocumentLike | null | undefined): Element | null {
  if (!doc) return null;
  return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
}

export function isFullscreenActive(doc: FullscreenDocumentLike | null | undefined): boolean {
  return getFullscreenElement(doc) !== null;
}

export function isFullscreenSupported(
  doc: FullscreenDocumentLike | null | undefined,
  el: FullscreenElementLike | null | undefined,
): boolean {
  if (!doc || !el) return false;
  const enabledFlag = doc.fullscreenEnabled ?? doc.webkitFullscreenEnabled;
  if (enabledFlag === false) return false;
  const hasRequest =
    typeof el.requestFullscreen === 'function' || typeof el.webkitRequestFullscreen === 'function';
  const hasExit =
    typeof doc.exitFullscreen === 'function' || typeof doc.webkitExitFullscreen === 'function';
  return hasRequest && hasExit;
}

export function getFullscreenButtonLabel(active: boolean): 'Enter Full Screen' | 'Exit Full Screen' {
  return active ? 'Exit Full Screen' : 'Enter Full Screen';
}

function classifyFullscreenError(err: unknown): FullscreenResult {
  const name =
    err && typeof err === 'object' && 'name' in err && typeof (err as { name: unknown }).name === 'string'
      ? (err as { name: string }).name
      : '';
  const msg = err instanceof Error ? err.message : '';
  const isDenied =
    name === 'NotAllowedError' ||
    name === 'SecurityError' ||
    /permission|denied|user gesture|disallowed|policy/i.test(msg);
  if (isDenied) {
    return { ok: false, reason: 'denied', message: FULLSCREEN_MESSAGES.denied };
  }
  return { ok: false, reason: 'failed', message: FULLSCREEN_MESSAGES.failed };
}

export async function enterFullscreen(
  el: FullscreenElementLike | null | undefined,
  doc: FullscreenDocumentLike | null | undefined,
): Promise<FullscreenResult> {
  if (!isFullscreenSupported(doc, el)) {
    return { ok: false, reason: 'unsupported', message: FULLSCREEN_MESSAGES.unsupported };
  }
  if (isFullscreenActive(doc)) {
    return { ok: true, active: true };
  }
  try {
    const req =
      typeof el!.requestFullscreen === 'function'
        ? el!.requestFullscreen.bind(el)
        : el!.webkitRequestFullscreen!.bind(el);
    await req();
    // Wait one microtask / confirm browser actually honored the request
    return { ok: true, active: isFullscreenActive(doc) };
  } catch (err) {
    return classifyFullscreenError(err);
  }
}

export async function exitFullscreen(
  doc: FullscreenDocumentLike | null | undefined,
): Promise<FullscreenResult> {
  if (!doc) {
    return { ok: false, reason: 'unsupported', message: FULLSCREEN_MESSAGES.unsupported };
  }
  if (!isFullscreenActive(doc)) {
    return { ok: true, active: false };
  }
  const exitFn =
    typeof doc.exitFullscreen === 'function'
      ? doc.exitFullscreen.bind(doc)
      : typeof doc.webkitExitFullscreen === 'function'
        ? doc.webkitExitFullscreen.bind(doc)
        : null;
  if (!exitFn) {
    return { ok: false, reason: 'unsupported', message: FULLSCREEN_MESSAGES.unsupported };
  }
  try {
    await exitFn();
    return { ok: true, active: isFullscreenActive(doc) };
  } catch (err) {
    return classifyFullscreenError(err);
  }
}

export async function toggleFullscreen(
  el: FullscreenElementLike | null | undefined,
  doc: FullscreenDocumentLike | null | undefined,
): Promise<FullscreenResult> {
  if (isFullscreenActive(doc)) {
    return exitFullscreen(doc);
  }
  return enterFullscreen(el, doc);
}

export function subscribeFullscreenChange(
  doc: FullscreenDocumentLike | null | undefined,
  onChange: (active: boolean) => void,
): () => void {
  if (!doc) return () => {};
  const handler = () => {
    onChange(isFullscreenActive(doc));
  };
  doc.addEventListener('fullscreenchange', handler);
  doc.addEventListener('webkitfullscreenchange', handler);
  return () => {
    doc.removeEventListener('fullscreenchange', handler);
    doc.removeEventListener('webkitfullscreenchange', handler);
  };
}

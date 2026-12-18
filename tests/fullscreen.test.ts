import assert from 'node:assert/strict';
import test from 'node:test';
import {
  FULLSCREEN_MESSAGES,
  enterFullscreen,
  exitFullscreen,
  getFullscreenButtonLabel,
  isFullscreenActive,
  isFullscreenSupported,
  subscribeFullscreenChange,
  toggleFullscreen,
  type FullscreenDocumentLike,
  type FullscreenElementLike,
} from '../client/utils/fullscreen.ts';

function createMockFullscreenEnv(options?: {
  enabled?: boolean;
  webkitOnly?: boolean;
  requestImpl?: () => Promise<void> | void;
  exitImpl?: () => Promise<void> | void;
  autoUpdateElement?: boolean;
}) {
  const listeners = new Map<string, Set<EventListenerOrEventListenerObject>>();
  const dummyEl = {} as Element;
  const auto = options?.autoUpdateElement ?? true;

  const doc: FullscreenDocumentLike = {
    fullscreenElement: null,
    webkitFullscreenElement: null,
    ...(options?.webkitOnly
      ? { webkitFullscreenEnabled: options?.enabled ?? true }
      : { fullscreenEnabled: options?.enabled ?? true }),
    addEventListener(type, fn) {
      let set = listeners.get(type);
      if (!set) {
        set = new Set();
        listeners.set(type, set);
      }
      set.add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
  };

  const emit = (type: string) => {
    for (const fn of listeners.get(type) ?? []) {
      if (typeof fn === 'function') fn({ type } as Event);
      else fn.handleEvent({ type } as Event);
    }
  };

  const el: FullscreenElementLike = {};

  if (options?.webkitOnly) {
    el.webkitRequestFullscreen = async () => {
      await options.requestImpl?.();
      if (auto) {
        doc.webkitFullscreenElement = dummyEl;
        emit('webkitfullscreenchange');
      }
    };
    doc.webkitExitFullscreen = async () => {
      await options.exitImpl?.();
      if (auto) {
        doc.webkitFullscreenElement = null;
        emit('webkitfullscreenchange');
      }
    };
  } else {
    el.requestFullscreen = async () => {
      await options?.requestImpl?.();
      if (auto) {
        doc.fullscreenElement = dummyEl;
        emit('fullscreenchange');
      }
    };
    doc.exitFullscreen = async () => {
      await options?.exitImpl?.();
      if (auto) {
        doc.fullscreenElement = null;
        emit('fullscreenchange');
      }
    };
  }

  return { doc, el, dummyEl, emit, listeners };
}

test('getFullscreenButtonLabel toggles between exact requested labels', () => {
  assert.equal(getFullscreenButtonLabel(false), 'Enter Full Screen');
  assert.equal(getFullscreenButtonLabel(true), 'Exit Full Screen');
});

test('enterFullscreen and exitFullscreen work with standard API and sync state', async () => {
  const { doc, el } = createMockFullscreenEnv();
  assert.equal(isFullscreenSupported(doc, el), true);
  assert.equal(isFullscreenActive(doc), false);

  const entered = await toggleFullscreen(el, doc);
  assert.deepEqual(entered, { ok: true, active: true });
  assert.equal(isFullscreenActive(doc), true);

  const exited = await toggleFullscreen(el, doc);
  assert.deepEqual(exited, { ok: true, active: false });
  assert.equal(isFullscreenActive(doc), false);
});

test('webkit-prefixed fullscreen API is supported for enter, exit, and change events', async () => {
  const { doc, el } = createMockFullscreenEnv({ webkitOnly: true });
  const observed: boolean[] = [];
  const unsubscribe = subscribeFullscreenChange(doc, (active) => observed.push(active));

  assert.equal(isFullscreenSupported(doc, el), true);
  const res1 = await enterFullscreen(el, doc);
  assert.deepEqual(res1, { ok: true, active: true });
  const res2 = await exitFullscreen(doc);
  assert.deepEqual(res2, { ok: true, active: false });
  assert.deepEqual(observed, [true, false]);

  unsubscribe();
  await enterFullscreen(el, doc);
  assert.deepEqual(observed, [true, false]);
});

test('reports unsupported gracefully when fullscreen is disabled or missing', async () => {
  const disabled = createMockFullscreenEnv({ enabled: false });
  assert.equal(isFullscreenSupported(disabled.doc, disabled.el), false);
  assert.deepEqual(await toggleFullscreen(disabled.el, disabled.doc), {
    ok: false,
    reason: 'unsupported',
    message: FULLSCREEN_MESSAGES.unsupported,
  });

  const missingEl: FullscreenElementLike = {};
  const missingDoc: FullscreenDocumentLike = {
    addEventListener() {},
    removeEventListener() {},
  };
  assert.equal(isFullscreenSupported(missingDoc, missingEl), false);
  assert.deepEqual(await enterFullscreen(missingEl, missingDoc), {
    ok: false,
    reason: 'unsupported',
    message: FULLSCREEN_MESSAGES.unsupported,
  });
});

test('reports permission denial cleanly for rejected promises and synchronous throws', async () => {
  const deniedErr = new Error('Permissions check failed');
  deniedErr.name = 'NotAllowedError';
  const deniedEnv = createMockFullscreenEnv({
    requestImpl: () => Promise.reject(deniedErr),
  });
  assert.deepEqual(await enterFullscreen(deniedEnv.el, deniedEnv.doc), {
    ok: false,
    reason: 'denied',
    message: FULLSCREEN_MESSAGES.denied,
  });

  const syncThrowEnv = createMockFullscreenEnv({
    requestImpl: () => {
      throw new Error('Blocked by security policy');
    },
  });
  assert.deepEqual(await toggleFullscreen(syncThrowEnv.el, syncThrowEnv.doc), {
    ok: false,
    reason: 'denied',
    message: FULLSCREEN_MESSAGES.denied,
  });

  const genericErrEnv = createMockFullscreenEnv({
    requestImpl: () => Promise.reject(new Error('Unexpected GPU error')),
  });
  assert.deepEqual(await enterFullscreen(genericErrEnv.el, genericErrEnv.doc), {
    ok: false,
    reason: 'failed',
    message: FULLSCREEN_MESSAGES.failed,
  });
});

test('subscribeFullscreenChange removes both listeners on unsubscribe', () => {
  const { doc, listeners } = createMockFullscreenEnv();
  const unsub = subscribeFullscreenChange(doc, () => {});
  assert.equal(listeners.get('fullscreenchange')?.size, 1);
  assert.equal(listeners.get('webkitfullscreenchange')?.size, 1);
  unsub();
  assert.equal(listeners.get('fullscreenchange')?.size, 0);
  assert.equal(listeners.get('webkitfullscreenchange')?.size, 0);
});

test('exitFullscreen when active handles failure gracefully without throwing', async () => {
  const { doc, dummyEl } = createMockFullscreenEnv({
    exitImpl: () => Promise.reject(new Error('exit failed')),
  });
  doc.fullscreenElement = dummyEl;
  assert.deepEqual(await exitFullscreen(doc), {
    ok: false,
    reason: 'failed',
    message: FULLSCREEN_MESSAGES.failed,
  });
});

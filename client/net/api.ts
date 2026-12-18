import type {
  CampaignSummary,
  CharacterType,
  CoinTransaction,
  CosmeticLoadoutPatch,
  PlayerSettings,
  UserProfile,
} from '../../shared/types.ts';

async function request<T>(
  path: string,
  opts: { method?: string; token?: string | null; body?: unknown } = {},
): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (opts.token) {
    headers.Authorization = `Bearer ${opts.token}`;
  }
  const res = await fetch(path, {
    method: opts.method ?? 'GET',
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    const errMsg =
      data && typeof data === 'object' && 'error' in data && typeof (data as { error: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Request failed (${res.status})`;
    throw new Error(errMsg);
  }
  return data as T;
}

export interface HealthStatus {
  status: string;
  storage: string;
  schemaVersion: number;
  activeRooms: number;
  connectedPlayers: number;
  playableLevels: number;
  totalCatalogLevels: number;
}

export const api = {
  health: () => request<HealthStatus>('/api/health'),
  createGuest: (displayName?: string) =>
    request<{ token: string; profile: UserProfile }>('/api/auth/guest', {
      method: 'POST',
      body: displayName ? { displayName } : {},
    }),
  register: (username: string, password: string, displayName: string) =>
    request<{ token: string; profile: UserProfile }>('/api/auth/register', {
      method: 'POST',
      body: { username, password, displayName },
    }),
  login: (username: string, password: string) =>
    request<{ token: string; profile: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: { username, password },
    }),
  linkAccount: (token: string, username: string, password: string) =>
    request<{ profile: UserProfile }>('/api/auth/link', {
      method: 'POST',
      token,
      body: { username, password },
    }),
  logout: (token: string) => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST', token }),
  me: (token: string) => request<{ profile: UserProfile }>('/api/auth/me', { token }),
  updateProfile: (
    token: string,
    patch: { displayName?: string; characterType?: CharacterType; color?: string },
  ) => request<{ profile: UserProfile }>('/api/profile', { method: 'PATCH', token, body: patch }),
  updateSettings: (token: string, patch: Partial<PlayerSettings>) =>
    request<{ settings: PlayerSettings }>('/api/settings', { method: 'PATCH', token, body: patch }),
  purchaseOutfit: (token: string, outfitId: string) =>
    request<{ profile: UserProfile }>('/api/shop/purchase', { method: 'POST', token, body: { outfitId } }),
  purchaseCharacter: (token: string, characterId: CharacterType) =>
    request<{ profile: UserProfile }>('/api/shop/purchase-character', { method: 'POST', token, body: { characterId } }),
  equipOutfit: (token: string, outfitId: string) =>
    request<{ profile: UserProfile }>('/api/shop/equip', { method: 'POST', token, body: { outfitId } }),
  equipLoadout: (token: string, patch: CosmeticLoadoutPatch) =>
    request<{ profile: UserProfile }>('/api/shop/equip-loadout', { method: 'POST', token, body: patch }),
  transactions: (token: string) => request<{ transactions: CoinTransaction[] }>('/api/transactions', { token }),
  campaigns: (token: string) => request<{ campaigns: CampaignSummary[] }>('/api/campaigns', { token }),
};

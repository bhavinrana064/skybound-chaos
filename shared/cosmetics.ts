import { CLOTHING_COLORS, HAIR_COLORS, OUTFIT_BY_ID } from './catalog.ts';
import {
  DEFAULT_HAIR_COLOR,
  DEFAULT_LOADOUT,
  type CharacterType,
  type CosmeticLoadout,
  type CosmeticSlot,
} from './types.ts';

const VALID_HAIR_HEX = new Set(HAIR_COLORS.map((c) => c.hex.toLowerCase()));
const VALID_CLOTHING_HEX = new Set(CLOTHING_COLORS.map((c) => c.hex.toLowerCase()));

export function formatCoins(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.trunc(amount) : 0;
  return safe.toLocaleString('en-US');
}

export function cloneLoadout(loadout: CosmeticLoadout): CosmeticLoadout {
  return { ...loadout };
}

export function slotToLoadoutKey(
  slot: CosmeticSlot,
): 'hair' | 'headwear' | 'top' | 'bottom' | 'footwear' | 'accessory' | 'fullOutfit' {
  return slot === 'full' ? 'fullOutfit' : slot;
}

export function loadoutFromLegacyOutfit(outfitId: string | null | undefined): CosmeticLoadout {
  const base: CosmeticLoadout = {
    ...DEFAULT_LOADOUT,
    fullOutfit: null,
  };
  if (!outfitId || !Object.prototype.hasOwnProperty.call(OUTFIT_BY_ID, outfitId)) {
    return { ...DEFAULT_LOADOUT };
  }
  const def = OUTFIT_BY_ID[outfitId];
  return applyItemToLoadout(base, def.id, def.slot);
}

function normalizeSlotItem(raw: unknown, expectedSlot: CosmeticSlot): string | null {
  if (typeof raw !== 'string') return null;
  if (!Object.prototype.hasOwnProperty.call(OUTFIT_BY_ID, raw)) return null;
  const def = OUTFIT_BY_ID[raw];
  if (def.slot !== expectedSlot) return null;
  if (expectedSlot === 'full' && def.bundleItemIds && def.bundleItemIds.length > 0) return null;
  return def.id;
}

export function normalizeLoadout(raw: unknown, fallbackOutfitId?: string): CosmeticLoadout {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return loadoutFromLegacyOutfit(fallbackOutfitId);
  }
  const obj = raw as Record<string, unknown>;
  const hairColor =
    typeof obj.hairColor === 'string' && VALID_HAIR_HEX.has(obj.hairColor.toLowerCase())
      ? obj.hairColor.toLowerCase()
      : DEFAULT_HAIR_COLOR;
  const topColor =
    typeof obj.topColor === 'string' && VALID_CLOTHING_HEX.has(obj.topColor.toLowerCase())
      ? obj.topColor.toLowerCase()
      : null;
  const bottomColor =
    typeof obj.bottomColor === 'string' && VALID_CLOTHING_HEX.has(obj.bottomColor.toLowerCase())
      ? obj.bottomColor.toLowerCase()
      : null;

  const fullOutfit = normalizeSlotItem(obj.fullOutfit, 'full');
  return {
    hair: normalizeSlotItem(obj.hair, 'hair'),
    hairColor,
    headwear: normalizeSlotItem(obj.headwear, 'headwear'),
    top: fullOutfit ? null : normalizeSlotItem(obj.top, 'top'),
    topColor,
    bottom: fullOutfit ? null : normalizeSlotItem(obj.bottom, 'bottom'),
    bottomColor,
    footwear: normalizeSlotItem(obj.footwear, 'footwear'),
    accessory: normalizeSlotItem(obj.accessory, 'accessory'),
    fullOutfit,
  };
}

export function applyItemToLoadout(
  base: CosmeticLoadout,
  itemId: string | null,
  slot: CosmeticSlot,
): CosmeticLoadout {
  const next: CosmeticLoadout = { ...base };
  if (itemId === null) {
    next[slotToLoadoutKey(slot)] = null;
    return next;
  }
  if (!Object.prototype.hasOwnProperty.call(OUTFIT_BY_ID, itemId)) {
    return next;
  }
  const def = OUTFIT_BY_ID[itemId];
  if (def.slot !== slot) {
    return next;
  }
  if (slot === 'full' && def.bundleItemIds && def.bundleItemIds.length > 0) {
    next.fullOutfit = null;
    for (const partId of def.bundleItemIds) {
      const part = OUTFIT_BY_ID[partId];
      if (!part) continue;
      if (part.slot === 'full') {
        next.fullOutfit = part.id;
        next.top = null;
        next.bottom = null;
      } else {
        next[slotToLoadoutKey(part.slot)] = part.id;
      }
    }
    return next;
  }
  if (slot === 'full') {
    next.fullOutfit = def.id;
    next.top = null;
    next.bottom = null;
    return next;
  }
  if (slot === 'top' || slot === 'bottom') {
    next.fullOutfit = null;
  }
  next[slotToLoadoutKey(slot)] = def.id;
  return next;
}

export function primaryLegacyOutfitId(loadout: CosmeticLoadout): string {
  return (
    loadout.fullOutfit ??
    loadout.top ??
    loadout.headwear ??
    loadout.accessory ??
    loadout.bottom ??
    loadout.footwear ??
    loadout.hair ??
    'starter_badge'
  );
}

export function serializeLoadoutKey(loadout: CosmeticLoadout | null | undefined): string {
  const l = loadout ?? DEFAULT_LOADOUT;
  return [
    l.hair ?? '',
    l.hairColor,
    l.headwear ?? '',
    l.top ?? '',
    l.topColor ?? '',
    l.bottom ?? '',
    l.bottomColor ?? '',
    l.footwear ?? '',
    l.accessory ?? '',
    l.fullOutfit ?? '',
  ].join('|');
}

export function areLoadoutsEqual(a: CosmeticLoadout, b: CosmeticLoadout): boolean {
  return serializeLoadoutKey(a) === serializeLoadoutKey(b);
}

export function isItemEquippedInLoadout(loadout: CosmeticLoadout, itemId: string): boolean {
  if (!Object.prototype.hasOwnProperty.call(OUTFIT_BY_ID, itemId)) return false;
  const def = OUTFIT_BY_ID[itemId];
  if (def.slot === 'full' && def.bundleItemIds && def.bundleItemIds.length > 0) {
    if (loadout.fullOutfit !== null) return false;
    return def.bundleItemIds.every((partId) => {
      const part = OUTFIT_BY_ID[partId];
      if (!part) return false;
      return loadout[slotToLoadoutKey(part.slot)] === part.id;
    });
  }
  return loadout[slotToLoadoutKey(def.slot)] === def.id;
}

export function listLoadoutItemIds(loadout: CosmeticLoadout): string[] {
  const ids = [
    loadout.hair,
    loadout.headwear,
    loadout.top,
    loadout.bottom,
    loadout.footwear,
    loadout.accessory,
    loadout.fullOutfit,
  ].filter((v): v is string => typeof v === 'string' && v.length > 0);
  return Array.from(new Set(ids));
}

export interface ResolvedVisibleCosmetics {
  hair: string | null;
  headwear: string | null;
  top: string | null;
  bottom: string | null;
  footwear: string | null;
  accessory: string | null;
  fullOutfit: string | null;
  hideSproutLeaf: boolean;
  hideAntenna: boolean;
  hideHorns: boolean;
  hideBackGear: boolean;
  hiddenNotes: string[];
}

/**
 * Pure visibility & anti-clipping resolver shared by the 3D rig builder and the
 * Wardrobe preview UI so hidden pieces are never clipped and always explained.
 */
export function resolveVisibleCosmetics(
  characterType: CharacterType,
  loadout: CosmeticLoadout,
): ResolvedVisibleCosmetics {
  const hiddenNotes: string[] = [];

  const fullDef = loadout.fullOutfit ? OUTFIT_BY_ID[loadout.fullOutfit] : undefined;
  let hair = loadout.hair && OUTFIT_BY_ID[loadout.hair] ? loadout.hair : null;
  let headwear = loadout.headwear && OUTFIT_BY_ID[loadout.headwear] ? loadout.headwear : null;
  let top = fullDef ? null : loadout.top && OUTFIT_BY_ID[loadout.top] ? loadout.top : null;
  let bottom = fullDef ? null : loadout.bottom && OUTFIT_BY_ID[loadout.bottom] ? loadout.bottom : null;
  let footwear = loadout.footwear && OUTFIT_BY_ID[loadout.footwear] ? loadout.footwear : null;
  let accessory = loadout.accessory && OUTFIT_BY_ID[loadout.accessory] ? loadout.accessory : null;

  if (loadout.top && fullDef) {
    top = null;
  }
  if (loadout.bottom && fullDef) {
    bottom = null;
  }

  if (headwear && fullDef?.coversHeadwear) {
    const hwName = OUTFIT_BY_ID[headwear]?.name ?? 'Headwear';
    hiddenNotes.push(`${hwName} tucked under ${fullDef.name}`);
    headwear = null;
  }

  const headDef = headwear ? OUTFIT_BY_ID[headwear] : undefined;
  if (hair) {
    if (fullDef?.coversHair) {
      hiddenNotes.push(`Hair tucked under ${fullDef.name}`);
      hair = null;
    } else if (headDef?.coversHair) {
      hiddenNotes.push(`Hair tucked under ${headDef.name}`);
      hair = null;
    }
  }

  const accDef = accessory ? OUTFIT_BY_ID[accessory] : undefined;
  if (accDef) {
    if (accDef.isEyewear && headDef?.coversEyes) {
      hiddenNotes.push(`${accDef.name} hidden behind ${headDef.name}`);
      accessory = null;
    } else if (accDef.isBack && fullDef?.coversBack) {
      hiddenNotes.push(`${accDef.name} tucked under ${fullDef.name}`);
      accessory = null;
    }
  }

  if (footwear && characterType === 'wisp') {
    const fwName = OUTFIT_BY_ID[footwear]?.name ?? 'Footwear';
    hiddenNotes.push(`${fwName} hidden on floating Wisp`);
    footwear = null;
  }

  const crownCoveredByHat = Boolean(fullDef?.coversHair || headDef?.coversHair);
  const crownCoveredByAny = crownCoveredByHat || Boolean(hair);
  const finalAccDef = accessory ? OUTFIT_BY_ID[accessory] : undefined;
  const hideBackGear = Boolean(fullDef?.coversBack || finalAccDef?.isBack);

  return {
    hair,
    headwear,
    top,
    bottom,
    footwear,
    accessory,
    fullOutfit: fullDef ? fullDef.id : null,
    hideSproutLeaf: crownCoveredByAny,
    hideAntenna: crownCoveredByHat,
    hideHorns: crownCoveredByHat,
    hideBackGear,
    hiddenNotes,
  };
}

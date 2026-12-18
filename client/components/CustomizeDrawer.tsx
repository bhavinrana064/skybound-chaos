import { useEffect, useState } from 'react';
import { Award, Check, ChevronLeft, History, Lock, RotateCcw, RotateCw, Undo2 } from 'lucide-react';
import {
  ACHIEVEMENTS,
  CHARACTER_BY_ID,
  CHARACTER_COLORS,
  CHARACTER_TYPES,
  CLOTHING_COLORS,
  HAIR_COLORS,
  OUTFIT_BY_ID,
  OUTFITS,
} from '../../shared/catalog.ts';
import {
  applyItemToLoadout,
  areLoadoutsEqual,
  cloneLoadout,
  formatCoins,
  isItemEquippedInLoadout,
  listLoadoutItemIds,
  primaryLegacyOutfitId,
  resolveVisibleCosmetics,
  slotToLoadoutKey,
} from '../../shared/cosmetics.ts';
import type {
  CharacterType,
  CoinTransaction,
  CosmeticLoadout,
  CosmeticLoadoutPatch,
  CosmeticRarity,
  CosmeticSlot,
  OutfitDef,
  UserProfile,
} from '../../shared/types.ts';
import { CoinIcon } from './BrandLogo.tsx';

export type DrawerTab = 'character' | 'outfits' | 'achievements';

const SLOT_TABS: ReadonlyArray<[CosmeticSlot, string]> = [
  ['hair', 'Hair'],
  ['headwear', 'Head'],
  ['top', 'Tops'],
  ['bottom', 'Bottoms'],
  ['footwear', 'Shoes'],
  ['accessory', 'Acc.'],
  ['full', 'Bundles'],
];

const RARITY_STYLE: Record<CosmeticRarity, string> = {
  starter: 'text-[#6ee7b7]',
  common: 'text-[#cbd5e1]',
  rare: 'text-[#7dd3fc]',
  epic: 'text-[#c4b5fd]',
  legendary: 'text-[#fcd34d]',
};

interface CustomizeDrawerProps {
  initialTab: DrawerTab;
  profile: UserProfile;
  transactions: CoinTransaction[];
  busy: boolean;
  error: string | null;
  onPreviewChange: (patch: {
    characterType: CharacterType;
    color: string;
    outfitId: string;
    loadout: CosmeticLoadout;
  }) => void;
  onRotateHero: (deltaRad: number) => void;
  onSaveCharacter: (displayName: string, characterType: CharacterType, color: string) => Promise<void>;
  onPurchaseCharacter: (characterId: CharacterType) => Promise<boolean>;
  onPurchaseOutfit: (outfitId: string) => Promise<boolean>;
  onEquipOutfit: (outfitId: string) => Promise<boolean>;
  onEquipLoadout: (patch: CosmeticLoadoutPatch) => Promise<boolean>;
  onRefreshTransactions: () => Promise<void>;
  onOpenAccount: () => void;
  onClose: () => void;
}

export function CustomizeDrawer({
  initialTab,
  profile,
  transactions,
  busy,
  error,
  onPreviewChange,
  onRotateHero,
  onSaveCharacter,
  onPurchaseCharacter,
  onPurchaseOutfit,
  onEquipOutfit,
  onEquipLoadout,
  onRefreshTransactions,
  onOpenAccount,
  onClose,
}: CustomizeDrawerProps) {
  const [tab, setTab] = useState<DrawerTab>(initialTab);
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [charType, setCharType] = useState<CharacterType>(profile.characterType);
  const [color, setColor] = useState(profile.color);
  const [previewLoadout, setPreviewLoadout] = useState<CosmeticLoadout>(() =>
    cloneLoadout(profile.equippedLoadout),
  );
  const [activeSlot, setActiveSlot] = useState<CosmeticSlot>('hair');
  const [showLedger, setShowLedger] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);
  const [justPurchased, setJustPurchased] = useState(false);
  const [localErr, setLocalErr] = useState<string | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  // Reset local preview only when switching accounts so browsing locked combos stays intact.
  useEffect(() => {
    setDisplayName(profile.displayName);
    setCharType(profile.characterType);
    setColor(profile.color);
    setPreviewLoadout(cloneLoadout(profile.equippedLoadout));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile.id]);

  useEffect(() => {
    onPreviewChange({
      characterType: charType,
      color,
      outfitId: primaryLegacyOutfitId(previewLoadout),
      loadout: previewLoadout,
    });
  }, [charType, color, previewLoadout, onPreviewChange]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalErr(null);
    const trimmed = displayName.trim();
    if (trimmed.length < 1 || trimmed.length > 20) {
      setLocalErr('Display name must be between 1 and 20 characters.');
      return;
    }
    await onSaveCharacter(trimmed, charType, color);
    setSavedFlag(true);
    window.setTimeout(() => setSavedFlag(false), 1800);
  };

  const handleToggleLedger = async () => {
    const next = !showLedger;
    setShowLedger(next);
    if (next) {
      await onRefreshTransactions();
    }
  };

  const ownedSet = new Set(profile.ownedOutfits);
  const isOwnedItem = (item: OutfitDef): boolean => {
    if (item.starter || ownedSet.has(item.id)) return true;
    if (item.bundleItemIds && item.bundleItemIds.length > 0) {
      return item.bundleItemIds.every((pid) => ownedSet.has(pid));
    }
    return false;
  };

  const handleEquipItem = async (item: OutfitDef) => {
    setPreviewLoadout((prev) => applyItemToLoadout(prev, item.id, item.slot));
    if (item.bundleItemIds && item.bundleItemIds.length > 0 && !ownedSet.has(item.id)) {
      const patch: CosmeticLoadoutPatch = { fullOutfit: null };
      for (const pid of item.bundleItemIds) {
        const part = OUTFIT_BY_ID[pid];
        if (!part) continue;
        patch[slotToLoadoutKey(part.slot)] = part.id;
      }
      await onEquipLoadout(patch);
      return;
    }
    await onEquipOutfit(item.id);
  };

  const handleClearSlot = async (slot: CosmeticSlot) => {
    const key = slotToLoadoutKey(slot);
    setPreviewLoadout((prev) => ({ ...prev, [key]: null }));
    if (profile.equippedLoadout[key] !== null) {
      await onEquipLoadout({ [key]: null });
    }
  };

  const handleColorPick = async (
    field: 'hairColor' | 'topColor' | 'bottomColor',
    value: string | null,
  ) => {
    setPreviewLoadout((prev) => ({ ...prev, [field]: value } as CosmeticLoadout));
    await onEquipLoadout({ [field]: value } as CosmeticLoadoutPatch);
  };

  const ownedChars = profile.ownedCharacters ?? [];
  const selectedCharDef = CHARACTER_BY_ID[charType] ?? CHARACTER_TYPES[0];
  const isSelectedCharOwned = selectedCharDef.starter || ownedChars.includes(charType);
  const canAffordSelectedChar = profile.coins >= selectedCharDef.price;
  const previewColorName =
    CHARACTER_COLORS.find((c) => c.hex.toLowerCase() === color.toLowerCase())?.name ?? 'Custom';

  const slotItems = OUTFITS.filter((o) => o.slot === activeSlot);
  const activeSlotKey = slotToLoadoutKey(activeSlot);
  const activeSlotEmptyInPreview = previewLoadout[activeSlotKey] === null;
  const activeSlotEmptyEquipped = profile.equippedLoadout[activeSlotKey] === null;

  const resolvedPreview = resolveVisibleCosmetics(charType, previewLoadout);
  const previewChanged = !areLoadoutsEqual(previewLoadout, profile.equippedLoadout);
  const unownedPreviewIds = listLoadoutItemIds(previewLoadout).filter(
    (id) => !ownedSet.has(id) && !(OUTFIT_BY_ID[id]?.starter ?? false),
  );
  const unownedPreviewTotal = unownedPreviewIds.reduce(
    (sum, id) => sum + (OUTFIT_BY_ID[id]?.price ?? 0),
    0,
  );

  const activeSummaryRows: Array<{ label: string; name: string; owned: boolean }> = (
    [
      ['Hair', previewLoadout.hair],
      ['Head', previewLoadout.headwear],
      ['Set', previewLoadout.fullOutfit],
      ['Top', previewLoadout.top],
      ['Bottom', previewLoadout.bottom],
      ['Shoes', previewLoadout.footwear],
      ['Acc.', previewLoadout.accessory],
    ] as ReadonlyArray<[string, string | null]>
  )
    .filter((pair): pair is [string, string] => Boolean(pair[1] && OUTFIT_BY_ID[pair[1]]))
    .map(([label, id]) => {
      const def = OUTFIT_BY_ID[id];
      return { label, name: def.name, owned: def.starter || ownedSet.has(id) };
    });

  const isDirty =
    displayName.trim() !== profile.displayName ||
    charType !== profile.characterType ||
    color !== profile.color;

  const previewCharStatus = isSelectedCharOwned
    ? charType === profile.characterType
      ? 'Selected'
      : 'Available'
    : canAffordSelectedChar
      ? `Locked · ${formatCoins(selectedCharDef.price)}`
      : 'Not Enough Coins';

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between sm:flex-row">
      {/* Left half: open viewport showing the live 3D showcase character */}
      <div className="relative flex flex-1 flex-col justify-between p-4 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="btn-secondary-slate pointer-events-auto inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-4 text-sm font-bold whitespace-nowrap"
          >
            <ChevronLeft className="h-4 w-4" />
            Back
          </button>

          <div
            data-testid="locker-preview-summary"
            className="panel-foundry pointer-events-auto hidden w-[268px] flex-col gap-1.5 rounded-xl px-3.5 py-2.5 text-xs md:flex"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-display font-extrabold text-[#fbf5e8]">{selectedCharDef.name}</span>
              <span
                className={
                  isSelectedCharOwned ? 'font-bold text-[#6ee7b7]' : 'font-bold text-[#fde68a]'
                }
              >
                {previewCharStatus}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[#c4cedb]">
              <span
                className="inline-block h-3 w-3 shrink-0 rounded-sm border border-white/40"
                style={{ backgroundColor: color }}
                aria-hidden="true"
              />
              <span>{previewColorName}</span>
            </div>

            {activeSummaryRows.length > 0 && (
              <dl className="flex flex-col gap-0.5 border-t border-[#334155]/70 pt-1.5 text-[11px]">
                {activeSummaryRows.map((row) => (
                  <div key={row.label} className="flex items-center justify-between gap-2">
                    <dt className="shrink-0 text-[#9fb0c7]">{row.label}</dt>
                    <dd
                      className={`truncate font-semibold ${
                        row.owned ? 'text-[#e9e2d4]' : 'text-[#fde68a]'
                      }`}
                    >
                      {row.name}
                    </dd>
                  </div>
                ))}
              </dl>
            )}

            {resolvedPreview.hiddenNotes.length > 0 && (
              <div className="flex flex-col gap-0.5 border-t border-[#334155]/70 pt-1.5 text-[11px] font-semibold text-[#fbbf24]">
                {resolvedPreview.hiddenNotes.map((note) => (
                  <p key={note}>{note}</p>
                ))}
              </div>
            )}

            {unownedPreviewTotal > 0 && (
              <div className="flex items-center justify-between gap-2 border-t border-[#334155]/70 pt-1.5 text-[11px] text-[#fde68a] tabular-nums">
                <span>Unowned in preview</span>
                <span className="font-extrabold">{formatCoins(unownedPreviewTotal)}</span>
              </div>
            )}

            {previewChanged && (
              <button
                type="button"
                onClick={() => setPreviewLoadout(cloneLoadout(profile.equippedLoadout))}
                className="mt-0.5 inline-flex min-h-[30px] items-center justify-center gap-1.5 rounded-lg border border-[#d8a44e]/55 bg-[#1a2232] px-2.5 text-[11px] font-bold text-[#fbf5e8] hover:border-[#f0ab3c]"
              >
                <Undo2 className="h-3.5 w-3.5" />
                Reset Preview
              </button>
            )}
          </div>
        </div>

        <div className="pointer-events-auto hidden items-center justify-center gap-2 self-center rounded-xl bg-[#141a24]/88 px-3 py-1.5 sm:flex">
          <button
            type="button"
            onClick={() => onRotateHero(-0.55)}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#f4ede0] hover:bg-white/10"
            aria-label="Rotate character left"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <span className="px-2 text-xs font-semibold text-[#e9e2d4] whitespace-nowrap">
            Drag character to spin
          </span>
          <button
            type="button"
            onClick={() => onRotateHero(0.55)}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#f4ede0] hover:bg-white/10"
            aria-label="Rotate character right"
          >
            <RotateCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Right workbench panel */}
      <aside
        aria-label="Character workshop and wardrobe"
        className="panel-foundry pointer-events-auto flex max-h-[68vh] w-full flex-col border-t-2 border-r-0 border-b-0 border-l-0 sm:max-h-full sm:w-[440px] sm:border-t-0 sm:border-l-2"
      >
        <div className="flex items-center justify-between border-b border-[#d8a44e]/35 px-5 py-4">
          <h2 className="font-display text-xl font-extrabold text-[#fbf5e8]">Workshop Locker</h2>
          <div className="flex items-center gap-1.5 rounded-lg bg-[#0f141e] px-3 py-1.5 text-sm font-extrabold text-[#f7be57] tabular-nums">
            <CoinIcon className="h-4 w-4" />
            <span>{formatCoins(profile.coins)}</span>
          </div>
        </div>

        {/* Tabs */}
        <div
          role="tablist"
          aria-label="Locker sections"
          className="grid grid-cols-3 border-b border-[#d8a44e]/35 bg-[#101520]"
        >
          {(
            [
              ['character', 'Character'],
              ['outfits', 'Wardrobe'],
              ['achievements', 'Medals'],
            ] as ReadonlyArray<[DrawerTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => {
                setTab(id);
                setShowLedger(false);
              }}
              className={`min-h-[44px] border-b-2 text-sm font-bold whitespace-nowrap transition ${
                tab === id
                  ? 'border-[#f0ab3c] bg-[#1a2232] text-[#f7be57]'
                  : 'border-transparent text-[#c4cedb] hover:text-[#fbf5e8]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {(error || localErr) && (
          <div
            role="alert"
            className="mx-5 mt-3 rounded-lg border border-[#e85d4a] bg-[#2a1618] px-3 py-2 text-xs font-semibold text-[#fecaca]"
          >
            {localErr ?? error}
          </div>
        )}

        {justPurchased && profile.isGuest && (
          <div className="mx-5 mt-3 flex items-center justify-between gap-2 rounded-lg border border-[#d8a44e]/60 bg-[#221c10] px-3 py-2 text-xs text-[#fde68a]">
            <span>Save your guest profile to keep unlocked items across reloads.</span>
            <button
              type="button"
              onClick={onOpenAccount}
              className="shrink-0 rounded bg-[#f0ab3c] px-2.5 py-1 font-extrabold text-[#141a24]"
            >
              Save Account
            </button>
          </div>
        )}

        <div className="foundry-scroll flex-1 overflow-y-auto px-5 py-4">
          {tab === 'character' && (
            <form onSubmit={handleSave} className="flex flex-col gap-5">
              <div>
                <label
                  htmlFor="display-name-input"
                  className="block text-xs font-bold tracking-wider text-[#d8c49a] uppercase"
                >
                  Display Name
                </label>
                <input
                  id="display-name-input"
                  type="text"
                  maxLength={20}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="mt-1.5 min-h-[42px] w-full rounded-lg border-2 border-[#334155] bg-[#0e131d] px-3 text-sm font-semibold text-[#fbf5e8] focus:border-[#f0ab3c]"
                  placeholder="Enter player name"
                />
              </div>

              <div>
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-bold tracking-wider text-[#d8c49a] uppercase">
                    Character ({CHARACTER_TYPES.length})
                  </span>
                  <span className="text-[11px] text-[#9fb0c7]">Identical speed &amp; jump</span>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {CHARACTER_TYPES.map((ct) => {
                    const selected = charType === ct.id;
                    const owned = ct.starter || ownedChars.includes(ct.id);
                    const affordable = profile.coins >= ct.price;
                    const statusText = owned
                      ? profile.characterType === ct.id
                        ? 'Selected'
                        : ct.starter
                          ? 'Free'
                          : 'Owned'
                      : affordable
                        ? `Locked · ${formatCoins(ct.price)}`
                        : `Locked · ${formatCoins(ct.price)}`;
                    return (
                      <button
                        key={ct.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setCharType(ct.id)}
                        className={`flex min-h-[82px] flex-col items-start justify-between rounded-xl border-2 px-3 py-2 text-left transition ${
                          selected
                            ? 'border-[#f0ab3c] bg-[#253147]'
                            : 'border-[#2b374c] bg-[#101622] hover:border-[#64748b]'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-1 text-sm font-extrabold text-[#fbf5e8]">
                          <span className="flex items-center gap-1.5 truncate">
                            <span className="text-[#f7be57]">{ct.glyph}</span>
                            <span className="truncate">{ct.name}</span>
                          </span>
                          {!owned && <Lock className="h-3 w-3 shrink-0 text-[#94a3b8]" />}
                        </div>
                        <span className="mt-0.5 text-[11px] leading-tight text-[#b9c6d8]">
                          {ct.tagline}
                        </span>
                        <div className="mt-1 flex w-full items-center justify-between gap-1 text-[10px] font-bold tabular-nums">
                          <span
                            className={
                              owned
                                ? 'text-[#6ee7b7]'
                                : affordable
                                  ? 'text-[#fde68a]'
                                  : 'text-[#94a3b8]'
                            }
                          >
                            {statusText}
                          </span>
                          {ct.rarity && !ct.starter && (
                            <span className={`capitalize ${RARITY_STYLE[ct.rarity]}`}>
                              {ct.rarity}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="block text-xs font-bold tracking-wider text-[#d8c49a] uppercase">
                  Primary Color
                </span>
                <div className="mt-2 grid grid-cols-4 gap-2">
                  {CHARACTER_COLORS.map((swatch) => {
                    const selected = color.toLowerCase() === swatch.hex.toLowerCase();
                    return (
                      <button
                        key={swatch.hex}
                        type="button"
                        aria-label={`Color ${swatch.name}`}
                        aria-pressed={selected}
                        onClick={() => setColor(swatch.hex)}
                        className={`flex h-11 items-center justify-center rounded-lg border-2 transition ${
                          selected ? 'border-[#fbf5e8] ring-2 ring-[#f0ab3c]' : 'border-[#0c1018]'
                        }`}
                        style={{ backgroundColor: swatch.hex }}
                      >
                        {selected && <Check className="h-5 w-5 text-[#141a24] stroke-[3]" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <p className="rounded-lg bg-[#0f141e] px-3 py-2 text-xs leading-relaxed text-[#c4cedb]">
                All ten characters share identical movement speed, jump height, collision size, and
                grab reach. Purely cosmetic — no loot boxes.
              </p>

              {!isSelectedCharOwned && (
                <button
                  type="button"
                  disabled={busy || !canAffordSelectedChar}
                  onClick={() => {
                    void onPurchaseCharacter(selectedCharDef.id).then((ok) => {
                      if (ok && profile.isGuest) setJustPurchased(true);
                    });
                  }}
                  className={`flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl text-sm font-extrabold whitespace-nowrap tabular-nums ${
                    canAffordSelectedChar
                      ? 'btn-primary-brass'
                      : 'cursor-not-allowed border border-[#334155] bg-[#141a26] text-[#8c97a8]'
                  }`}
                >
                  <CoinIcon className="h-4 w-4" />
                  {canAffordSelectedChar
                    ? `Unlock ${selectedCharDef.name} (${formatCoins(selectedCharDef.price)} coins)`
                    : `Not Enough Coins · ${formatCoins(selectedCharDef.price)} needed`}
                </button>
              )}

              <button
                type="submit"
                disabled={busy || !isSelectedCharOwned || (!isDirty && !savedFlag)}
                className="btn-primary-brass min-h-[44px] w-full rounded-xl text-sm font-extrabold whitespace-nowrap disabled:opacity-55"
              >
                {!isSelectedCharOwned
                  ? `Unlock ${selectedCharDef.name} to Equip`
                  : savedFlag
                    ? 'Saved to Profile'
                    : busy
                      ? 'Saving…'
                      : 'Save Character'}
              </button>
            </form>
          )}

          {tab === 'outfits' && (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-[#c4cedb]">
                  {OUTFITS.length} items · mix &amp; match preview · fixed prices.
                </p>
                <button
                  type="button"
                  onClick={handleToggleLedger}
                  className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg border border-[#d8a44e]/45 bg-[#101622] px-2.5 text-xs font-bold text-[#f4ede0] whitespace-nowrap hover:border-[#f0ab3c]"
                >
                  <History className="h-3.5 w-3.5" />
                  {showLedger ? 'Wardrobe' : 'History'}
                </button>
              </div>

              {!showLedger && (
                <>
                  <div
                    className="grid grid-cols-4 gap-1.5"
                    role="group"
                    aria-label="Filter wardrobe by slot"
                  >
                    {SLOT_TABS.map(([slot, label]) => {
                      const active = activeSlot === slot;
                      return (
                        <button
                          key={slot}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setActiveSlot(slot)}
                          className={`min-h-[32px] rounded-md border px-2 text-[11px] font-bold whitespace-nowrap transition ${
                            active
                              ? 'border-[#f0ab3c] bg-[#243046] text-[#f7be57]'
                              : 'border-[#273245] bg-[#0f141e] text-[#c4cedb] hover:border-[#64748b]'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                    {previewChanged ? (
                      <button
                        type="button"
                        onClick={() => setPreviewLoadout(cloneLoadout(profile.equippedLoadout))}
                        className="min-h-[32px] rounded-md border border-[#d8a44e]/55 bg-[#1b2230] px-2 text-[11px] font-bold text-[#fde68a] whitespace-nowrap hover:border-[#f0ab3c] md:hidden"
                      >
                        Reset
                      </button>
                    ) : null}
                  </div>

                  {/* Mobile inline anti-clipping note */}
                  {resolvedPreview.hiddenNotes.length > 0 && (
                    <div className="rounded-lg border border-[#d8a44e]/45 bg-[#1f1a10] px-3 py-1.5 text-[11px] font-semibold text-[#fbbf24] md:hidden">
                      {resolvedPreview.hiddenNotes.join(' · ')}
                    </div>
                  )}

                  {/* Hair color picker */}
                  {activeSlot === 'hair' && (
                    <div className="rounded-xl border border-[#273245] bg-[#0f141e] p-2.5">
                      <div className="mb-1.5 flex items-center justify-between text-[11px]">
                        <span className="font-bold tracking-wider text-[#d8c49a] uppercase">
                          Hair Color
                        </span>
                        <span className="text-[#c4cedb]">
                          {HAIR_COLORS.find(
                            (c) => c.hex.toLowerCase() === previewLoadout.hairColor.toLowerCase(),
                          )?.name ?? 'Custom'}
                        </span>
                      </div>
                      <div className="grid grid-cols-5 gap-1.5">
                        {HAIR_COLORS.map((swatch) => {
                          const selected =
                            previewLoadout.hairColor.toLowerCase() === swatch.hex.toLowerCase();
                          return (
                            <button
                              key={swatch.hex}
                              type="button"
                              disabled={busy}
                              aria-label={`Hair color ${swatch.name}`}
                              aria-pressed={selected}
                              onClick={() => void handleColorPick('hairColor', swatch.hex)}
                              className={`flex h-8 items-center justify-center rounded-md border-2 transition ${
                                selected
                                  ? 'border-[#fbf5e8] ring-2 ring-[#f0ab3c]'
                                  : 'border-[#0c1018]'
                              }`}
                              style={{ backgroundColor: swatch.hex }}
                            >
                              {selected && (
                                <Check className="h-4 w-4 text-[#ffffff] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] stroke-[3]" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Clothing dye picker for tops & bottoms */}
                  {(activeSlot === 'top' || activeSlot === 'bottom') && (
                    <div className="rounded-xl border border-[#273245] bg-[#0f141e] p-2.5">
                      <div className="mb-1.5 flex items-center justify-between text-[11px]">
                        <span className="font-bold tracking-wider text-[#d8c49a] uppercase">
                          {activeSlot === 'top' ? 'Top Dye' : 'Bottom Dye'}
                        </span>
                        <span className="text-[#c4cedb]">
                          {(() => {
                            const cur =
                              activeSlot === 'top'
                                ? previewLoadout.topColor
                                : previewLoadout.bottomColor;
                            if (!cur) return 'Default';
                            return (
                              CLOTHING_COLORS.find((c) => c.hex.toLowerCase() === cur.toLowerCase())
                                ?.name ?? 'Custom'
                            );
                          })()}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(() => {
                          const field = activeSlot === 'top' ? 'topColor' : 'bottomColor';
                          const current = previewLoadout[field];
                          return (
                            <>
                              <button
                                type="button"
                                disabled={busy}
                                aria-pressed={current === null}
                                onClick={() => void handleColorPick(field, null)}
                                className={`h-7 rounded-md border px-2 text-[10px] font-bold ${
                                  current === null
                                    ? 'border-[#f0ab3c] bg-[#243046] text-[#f7be57]'
                                    : 'border-[#334155] bg-[#141a26] text-[#c4cedb]'
                                }`}
                              >
                                Default
                              </button>
                              {CLOTHING_COLORS.map((swatch) => {
                                const selected =
                                  current?.toLowerCase() === swatch.hex.toLowerCase();
                                return (
                                  <button
                                    key={swatch.hex}
                                    type="button"
                                    disabled={busy}
                                    aria-label={`${activeSlot === 'top' ? 'Top' : 'Bottom'} dye ${swatch.name}`}
                                    aria-pressed={selected}
                                    onClick={() => void handleColorPick(field, swatch.hex)}
                                    className={`flex h-7 w-7 items-center justify-center rounded-md border-2 ${
                                      selected
                                        ? 'border-[#fbf5e8] ring-1 ring-[#f0ab3c]'
                                        : 'border-[#0c1018]'
                                    }`}
                                    style={{ backgroundColor: swatch.hex }}
                                  >
                                    {selected && (
                                      <Check className="h-3.5 w-3.5 text-[#ffffff] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] stroke-[3]" />
                                    )}
                                  </button>
                                );
                              })}
                            </>
                          );
                        })()}
                      </div>
                    </div>
                  )}

                  {/* Unequip current slot option */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#9fb0c7]">
                      Click any item to preview on your character.
                    </span>
                    <button
                      type="button"
                      disabled={busy || (activeSlotEmptyInPreview && activeSlotEmptyEquipped)}
                      onClick={() => void handleClearSlot(activeSlot)}
                      className="min-h-[28px] shrink-0 rounded-md border border-[#334155] bg-[#101622] px-2.5 text-[11px] font-bold text-[#d4dce8] hover:border-[#f0ab3c] disabled:opacity-45"
                    >
                      {activeSlot === 'hair'
                        ? 'None (No Hair)'
                        : activeSlot === 'full'
                          ? 'Clear Set'
                          : 'None'}
                    </button>
                  </div>
                </>
              )}

              {showLedger ? (
                <div className="flex flex-col gap-2">
                  <h3 className="text-xs font-bold tracking-wider text-[#d8c49a] uppercase">
                    Coin Ledger
                  </h3>
                  {transactions.length === 0 ? (
                    <p className="rounded-lg bg-[#0f141e] p-4 text-center text-xs text-[#9fb0c7]">
                      No coin transactions yet. Reach checkpoints, discover hidden caches, and clear
                      levels to earn coins.
                    </p>
                  ) : (
                    <ul className="flex flex-col gap-1.5">
                      {transactions.map((tx) => (
                        <li
                          key={tx.id}
                          className="flex items-center justify-between gap-3 rounded-lg bg-[#0f141e] px-3 py-2 text-xs"
                        >
                          <span className="text-[#e9e2d4]">{tx.reason}</span>
                          <span
                            className={`font-mono-code shrink-0 font-bold tabular-nums ${
                              tx.amount >= 0 ? 'text-[#34d399]' : 'text-[#fca5a5]'
                            }`}
                          >
                            {tx.amount >= 0 ? `+${formatCoins(tx.amount)}` : formatCoins(tx.amount)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : (
                <ul className="flex flex-col gap-2.5">
                  {slotItems.map((outfit) => {
                    const owned = isOwnedItem(outfit);
                    const equipped = isItemEquippedInLoadout(profile.equippedLoadout, outfit.id);
                    const previewing = isItemEquippedInLoadout(previewLoadout, outfit.id);
                    const affordable = profile.coins >= outfit.price;
                    const isBundle = Boolean(
                      outfit.bundleItemIds && outfit.bundleItemIds.length > 0,
                    );
                    const bundleNames = isBundle
                      ? outfit.bundleItemIds!.map((pid) => OUTFIT_BY_ID[pid]?.name ?? pid)
                      : [];
                    const bundleSum = isBundle
                      ? outfit.bundleItemIds!.reduce(
                          (sum, pid) => sum + (OUTFIT_BY_ID[pid]?.price ?? 0),
                          0,
                        )
                      : 0;
                    const bundleSavings = Math.max(0, bundleSum - outfit.price);
                    const stateLabel = equipped
                      ? 'Equipped'
                      : owned
                        ? outfit.starter
                          ? 'Free'
                          : 'Owned'
                        : affordable
                          ? 'Locked'
                          : 'Not Enough Coins';

                    return (
                      <li
                        key={outfit.id}
                        className={`rounded-xl border-2 p-3 transition ${
                          previewing
                            ? 'border-[#f0ab3c] bg-[#212c40]'
                            : 'border-[#273245] bg-[#101622]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewLoadout((prev) =>
                                applyItemToLoadout(prev, outfit.id, outfit.slot),
                              )
                            }
                            className="min-w-0 flex-1 text-left"
                          >
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className="inline-block h-3 w-3 shrink-0 rounded-sm border border-black/40"
                                style={{ backgroundColor: outfit.accentColor }}
                                aria-hidden="true"
                              />
                              <span className="font-display text-sm font-extrabold text-[#fbf5e8]">
                                {outfit.name}
                              </span>
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[10px] font-bold">
                              <span
                                className={
                                  equipped || owned
                                    ? 'text-[#6ee7b7]'
                                    : affordable
                                      ? 'text-[#fde68a]'
                                      : 'text-[#94a3b8]'
                                }
                              >
                                {stateLabel}
                              </span>
                              {outfit.rarity && (
                                <>
                                  <span className="text-[#475569]" aria-hidden="true">
                                    ·
                                  </span>
                                  <span className={`capitalize ${RARITY_STYLE[outfit.rarity]}`}>
                                    {outfit.rarity}
                                  </span>
                                </>
                              )}
                              {outfit.theme && (
                                <>
                                  <span className="text-[#475569]" aria-hidden="true">
                                    ·
                                  </span>
                                  <span className="text-[#d8c49a]">{outfit.theme}</span>
                                </>
                              )}
                              {bundleSavings > 0 && !owned && (
                                <>
                                  <span className="text-[#475569]" aria-hidden="true">
                                    ·
                                  </span>
                                  <span className="text-[#86efac]">
                                    Save {formatCoins(bundleSavings)}
                                  </span>
                                </>
                              )}
                            </div>
                            <p className="mt-1 text-xs leading-snug text-[#b9c6d8]">
                              {outfit.description}
                            </p>
                            {isBundle && (
                              <p className="mt-1 text-[11px] leading-snug text-[#9fb0c7]">
                                Includes: {bundleNames.join(', ')}
                              </p>
                            )}
                          </button>

                          <div className="shrink-0">
                            {equipped ? (
                              <span className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[#14332a] px-3 text-xs font-extrabold text-[#6ee7b7] whitespace-nowrap">
                                <Check className="h-3.5 w-3.5" />
                                Equipped
                              </span>
                            ) : owned ? (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleEquipItem(outfit)}
                                className="btn-teal min-h-[36px] rounded-lg px-3 text-xs font-extrabold whitespace-nowrap disabled:opacity-50"
                              >
                                {isBundle ? 'Equip Set' : 'Equip'}
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={busy || !affordable}
                                onClick={() => {
                                  setPreviewLoadout((prev) =>
                                    applyItemToLoadout(prev, outfit.id, outfit.slot),
                                  );
                                  void onPurchaseOutfit(outfit.id).then((ok) => {
                                    if (ok && profile.isGuest) setJustPurchased(true);
                                  });
                                }}
                                className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg px-3 text-xs font-extrabold whitespace-nowrap tabular-nums ${
                                  affordable
                                    ? 'btn-primary-brass'
                                    : 'cursor-not-allowed border border-[#334155] bg-[#141a26] text-[#8c97a8]'
                                }`}
                                aria-label={
                                  affordable
                                    ? `Buy ${outfit.name} for ${formatCoins(outfit.price)} coins`
                                    : `${outfit.name} costs ${formatCoins(outfit.price)} coins, need ${formatCoins(outfit.price - profile.coins)} more`
                                }
                              >
                                {!affordable && <Lock className="h-3 w-3" />}
                                <CoinIcon className="h-3.5 w-3.5" />
                                {affordable
                                  ? `Buy ${formatCoins(outfit.price)}`
                                  : formatCoins(outfit.price)}
                              </button>
                            )}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          {tab === 'achievements' && (
            <div className="flex flex-col gap-2.5">
              <p className="text-xs text-[#c4cedb]">
                Unlocked {profile.achievements.length} of {ACHIEVEMENTS.length} workshop medals.
              </p>
              <ul className="flex flex-col gap-2">
                {ACHIEVEMENTS.map((ach) => {
                  const done = profile.achievements.includes(ach.id);
                  return (
                    <li
                      key={ach.id}
                      className={`flex items-start gap-3 rounded-xl border-2 p-3 ${
                        done ? 'border-[#10b981]/65 bg-[#122620]' : 'border-[#273245] bg-[#101622]'
                      }`}
                    >
                      <div
                        className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                          done ? 'bg-[#10b981] text-[#0c1412]' : 'bg-[#1d2636] text-[#7c8aa0]'
                        }`}
                      >
                        <Award className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-sm font-extrabold text-[#fbf5e8]">
                            {ach.name}
                          </span>
                          <span className="font-mono-code shrink-0 text-xs font-bold text-[#f7be57] tabular-nums">
                            +{formatCoins(ach.bonusCoins)}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-[#b9c6d8]">{ach.description}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}

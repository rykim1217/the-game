export const FIRE_CARDS = new Set([22, 33, 44, 55, 66, 77]);

export function canPlayCardOnPile(card, pile) {
  if (pile.direction === 'asc') {
    if (card > pile.top) return { valid: true, isBackwards: false, diff: card - pile.top };
    if (card === pile.top - 10) return { valid: true, isBackwards: true, diff: -10 };
    return { valid: false, isBackwards: false, diff: 0 };
  }
  if (card < pile.top) return { valid: true, isBackwards: false, diff: card - pile.top };
  if (card === pile.top + 10) return { valid: true, isBackwards: true, diff: 10 };
  return { valid: false, isBackwards: false, diff: 0 };
}

export function getCardPlayability(card, piles) {
  let canPlay = false;
  let hasBackwards = false;
  const validPileIds = [];

  for (const pile of piles) {
    const res = canPlayCardOnPile(card, pile);
    if (res.valid) {
      canPlay = true;
      validPileIds.push(pile.id);
      if (res.isBackwards) hasBackwards = true;
    }
  }
  return { canPlay, hasBackwards, validPileIds };
}

export const SIGNAL_META = {
  dont_touch: { emoji: '✋', label: '건드리지 마', colorClass: 'signal-danger' },
  want: { emoji: '👀', label: '여기 쓸게', colorClass: 'signal-info' },
  jump10: { emoji: '⚡', label: '10 점프!', colorClass: 'signal-gold' },
};

export const QUICK_REACTIONS = [
  { emoji: '😱', text: '아앗!' },
  { emoji: '🔥', text: '나이스!' },
  { emoji: '🙏', text: '제발~' },
  { emoji: '🤫', text: '아껴줘!' },
  { emoji: '⚡', text: '10 점프!' },
  { emoji: '💖', text: '최고!' },
];

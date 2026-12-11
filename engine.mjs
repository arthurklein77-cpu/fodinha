export const RANKS = [4, 5, 6, 7, 10, 11, 12, 1, 2, 3];
export const SUITS = ['ouro', 'espada', 'copas', 'paus'];
export const NAMES = ['Você', 'Cotoco', 'Oreiudo', 'Babão', 'Tartaro', 'Gordão'];
export const DEFAULTS = { forbidSum: true, secondWins: false, progression: 'descending' };
export function deck() { return SUITS.flatMap(suit => RANKS.map(rank => ({ rank, suit, id: `${rank}-${suit}` }))); }
export function nextRank(rank) { return RANKS[(RANKS.indexOf(rank) + 1) % RANKS.length]; }
export function strength(card, vira) { return card.rank === nextRank(vira.rank) ? 20 + SUITS.indexOf(card.suit) : RANKS.indexOf(card.rank); }
export function resolveTrick(plays, vira, secondWins = false) {
  const sorted = plays.map(p => ({ ...p, value: strength(p.card, vira) })).sort((a, b) => b.value - a.value);
  const top = sorted.filter(p => p.value === sorted[0].value);
  if (top.length === 1) return top[0].player;
  if (!secondWins) return null;
  const lower = sorted.filter(p => p.value < sorted[0].value);
  if (!lower.length) return null;
  return lower.filter(p => p.value === lower[0].value).length === 1 ? lower[0].player : null;
}
export function createGame(options = {}, random = Math.random) {
  const game = { options: { ...DEFAULTS, ...options }, players: NAMES.map((name, id) => ({ id, name, score: 0, out: false, hand: [], bid: null, won: 0 })), size: 1, direction: 1, round: 0, leader: 0, roundStarter: 0, phase: 'idle', random, log: [], plays: [], history: [] };
  deal(game);
  return game;
}
export function active(game) { return game.players.filter(p => !p.out); }
function nextPlayer(game, from) {
  for (let i = 1; i <= game.players.length; i++) {
    const id = (from + i) % game.players.length;
    if (!game.players[id].out) return id;
  }
}
function order(game, first) {
  const result = [first];
  while (result.length < active(game).length) result.push(nextPlayer(game, result.at(-1)));
  return result;
}
export function deal(game) {
  const cards = deck();
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(game.random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  game.vira = cards.pop();
  for (const p of game.players) { p.hand = p.out ? [] : cards.splice(0, game.size); p.bid = null; p.won = 0; }
  game.round++;
  game.trick = 1;
  game.plays = [];
  game.history = [];
  game.order = order(game, game.leader);
  game.turn = game.order[0];
  game.phase = 'bidding';
  game.log = [`Rodada ${game.round}: ${game.size === 1 ? 'uma carta às cegas' : `${game.size} cartas na mão`}.`];
}
export function allowedBids(game) {
  const called = active(game).filter(p => p.bid !== null);
  const sum = called.reduce((v, p) => v + p.bid, 0);
  return Array.from({ length: game.size + 1 }, (_, i) => i).filter(i => !(game.options.forbidSum && called.length === active(game).length - 1 && sum + i === game.size));
}
export function bid(game, player, value) {
  if (game.phase !== 'bidding' || player !== game.turn || !allowedBids(game).includes(value)) throw new Error('Chamada inválida');
  game.players[player].bid = value;
  game.log.push(`${game.players[player].name} chamou ${value}.`);
  const next = game.order.find(id => game.players[id].bid === null);
  if (next === undefined) { game.phase = 'playing'; game.turn = game.leader; }
  else game.turn = next;
}
export function play(game, player, cardId) {
  const p = game.players[player];
  const index = p.hand.findIndex(c => c.id === cardId);
  if (game.phase !== 'playing' || game.turn !== player || index < 0) throw new Error('Jogada inválida');
  game.plays.push({ player, card: p.hand.splice(index, 1)[0] });
  if (game.plays.length === active(game).length) {
    game.trickWinner = resolveTrick(game.plays, game.vira, game.options.secondWins);
    if (game.trickWinner !== null) game.players[game.trickWinner].won++;
    game.log.push(game.trickWinner === null ? `Vaza ${game.trick}: empardou, ninguem fez` : `Vaza ${game.trick}: ${game.players[game.trickWinner].name} ganhou a mão.`);
    game.phase = 'trickEnd';
  } else game.turn = nextPlayer(game, player);
}
export function advanceTrick(game) {
  if (game.phase !== 'trickEnd') throw new Error('Vaza em andamento');
  game.history.push(...game.plays);
  if (game.trick === game.size) {
    game.result = active(game).map(p => ({ id: p.id, bid: p.bid, won: p.won, penalty: Math.abs(p.bid - p.won) }));
    game.eliminated = [];
    for (const r of game.result) {
      const p = game.players[r.id];
      p.score += r.penalty;
      if (p.score >= 5) { p.out = true; game.eliminated.push(p.id); }
    }
    game.phase = active(game).length <= 1 ? 'finished' : 'roundEnd';
    game.champion = active(game)[0]?.id ?? null;
    return;
  }
  if (game.trickWinner !== null) game.leader = game.trickWinner;
  game.trick++;
  game.plays = [];
  game.turn = game.leader;
  game.phase = 'playing';
}
export function advanceRound(game) {
  if (game.phase !== 'roundEnd') throw new Error('Rodada em andamento');
  if (game.eliminated.length) { game.size = 1; game.direction = 1; }
  else if (game.size === 6 && game.options.progression === 'reset') { game.size = 1; game.direction = 1; }
  else {
    if (game.size === 6) game.direction = -1;
    if (game.size === 1) game.direction = 1;
    game.size += game.direction;
  }
  // The opening seat rotates each round, independently of who took the last trick.
  game.roundStarter = nextPlayer(game, game.roundStarter ?? 0);
  game.leader = game.roundStarter;
  deal(game);
}
export function botBid(game, id) {
  const p = game.players[id];
  let estimate;
  if (game.size === 1) {
    // Blind players can only use opponents' cards, never their own.
    const visible = active(game).filter(x => x.id !== id).flatMap(x => x.hand);
    const best = Math.max(...visible.map(c => strength(c, game.vira)));
    const known = new Set([...visible, game.vira].map(c => c.id));
    const unknown = deck().filter(c => !known.has(c.id));
    estimate = unknown.filter(c => strength(c, game.vira) > best).length / unknown.length > 0.28 ? 1 : 0;
  } else {
    estimate = Math.round(p.hand.reduce((sum, c) => sum + (strength(c, game.vira) >= 20 ? .9 : strength(c, game.vira) / 21), 0));
  }
  const legal = allowedBids(game);
  return legal.reduce((best, n) => Math.abs(n - estimate) < Math.abs(best - estimate) ? n : best, legal[0]);
}
export function botCard(game, id) {
  const p = game.players[id];
  if (p.hand.length === 1) return p.hand[0].id;
  const sorted = [...p.hand].sort((a, b) => strength(a, game.vira) - strength(b, game.vira));
  if (p.won >= p.bid) return sorted[0].id;
  const best = Math.max(-1, ...game.plays.map(x => strength(x.card, game.vira)));
  return (sorted.find(c => strength(c, game.vira) > best) ?? sorted[0]).id;
}

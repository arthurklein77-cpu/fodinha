import { NAMES, DEFAULTS, createGame, active, allowedBids, bid, play, advanceTrick, advanceRound, botBid, botCard } from './engine.mjs';

const $ = s => document.querySelector(s);
const arrow = '<svg class="arrow-icon" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 16 16 4M4 4h12v12" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>';
let game = null;
let timer;
let sound = false;
let audio;
let options = { ...DEFAULTS };
try { options = { ...options, ...JSON.parse(localStorage.getItem('fodinha-rules') || '{}') }; } catch {}
const suits = { ouro: 'ouros', espada: 'espadas', copas: 'copas', paus: 'paus' };
function cardHTML(card, { back = false, playable = false, small = false, index = 0, fanPosition = null } = {}) {
  const name = back ? 'Sua carta está oculta' : `${card.rank} de ${suits[card.suit]}`;
  const tag = playable ? 'button' : 'div';
  const col = back ? 1 : card.rank - 1;
  const row = back ? 4 : { ouro: 0, copas: 1, espada: 2, paus: 3 }[card.suit];
  const x = col * 119 + 1;
  const y = back ? 728 : row * 182 + 1;
  const height = back ? 179 : 180;
  const positionX = x / (1428 - 118) * 100;
  const positionY = y / (907 - height) * 100;
  return `<${tag} class="card printed-card ${back ? 'back' : 'face'} ${small ? 'small' : ''} ${playable ? 'playable' : ''}" ${playable ? `data-card="${card.id}"` : ''} aria-label="${name}" ${!back && !playable ? 'tabindex="0" role="img"' : ''} style="--tilt:${index % 2 ? 2 : -2}deg;${fanPosition === null ? '' : `--fan-angle:${fanPosition * 7}deg;--fan-drop:${Math.abs(fanPosition) * 4}px;--fan-index:${index}`}"><span class="card-skin" aria-hidden="true" style="background-size:${1428 / 118 * 100}% ${907 / height * 100}%;background-position:${positionX}% ${positionY}%"></span></${tag}>`;
}
function portrait(id) {
  const colors = ['#cbaf83', '#98a18b', '#c49b75', '#b6ad8d', '#979c84', '#c09573'];
  const ears = id === 2 ? '<ellipse cx="14" cy="35" rx="7" ry="10"/><ellipse cx="66" cy="35" rx="7" ry="10"/>' : '<ellipse cx="20" cy="36" rx="4" ry="6"/><ellipse cx="60" cy="36" rx="4" ry="6"/>';
  const hair = [
    '<path d="M21 30q-1-19 19-19 20 0 20 20L48 21l-8 6-8-6z" fill="#4e4639"/>',
    '<path d="M17 27q3-17 23-17t23 17z" fill="#706b4c"/><path d="M12 27h56v5H12z" fill="#3d493c"/>',
    '<path d="M23 27q0-19 17-18 17-1 17 18l-10-8-7 4-7-4z" fill="#5d4535"/>',
    '<path d="M21 29q-4-21 17-21 20-1 22 18l-10-7-5 8-8-7-5 7z" fill="#5e4938"/>',
    '<path d="M19 25q5-14 21-14 16 0 21 14l-13-4-8 3-8-3z" fill="#dad2ba"/><path d="M24 39h13v8H24zm19 0h13v8H43zm-6 3h6" fill="none" stroke="#544c3d" stroke-width="2"/>',
    '<path d="M19 24q5-16 22-15 21 0 23 18l-20-4-13 3z" fill="#66482f"/>'
  ];
  return `<svg viewBox="0 0 80 80" class="portrait" aria-hidden="true"><circle cx="40" cy="40" r="40" fill="${colors[id]}"/><path d="M7 81q1-24 33-24t33 24" fill="${['#435b4a', '#655f4c', '#824c35', '#6e775a', '#4d5c55', '#91754b'][id]}"/><g fill="#d2ae81" stroke="#72533c" stroke-width="1.3">${ears}<ellipse cx="40" cy="37" rx="${id === 5 ? 24 : 20}" ry="25"/></g>${hair[id]}<path d="m27 34 7-2m12 0 7 2" stroke="#594735" stroke-width="2"/><circle cx="31" cy="38" r="1.7" fill="#392f25"/><circle cx="49" cy="38" r="1.7" fill="#392f25"/><path d="m40 38-3 8h5" stroke="#9e7350" fill="none" stroke-width="1.5"/><path d="M31 51q9 ${id === 3 ? 11 : 5} 18 0" stroke="#704a34" stroke-width="2" fill="${id === 3 ? '#745440' : 'none'}"/>${id === 1 ? '<path d="M28 49q6-7 12-2 6-5 12 2l-12 2z" fill="#63503c"/>' : ''}${id === 3 ? '<path d="M47 55q7 10 2 12-5-1-2-12" fill="#a5c0b3"/>' : ''}</svg>`;
}
function sticks(score) {
  return `<span class="sticks ${score >= 5 ? 'five' : ''}" aria-label="${score} pontos">${Array.from({ length: Math.min(score, 5) }, (_, i) => `<i style="--stick:${i}"></i>`).join('')}${score > 5 ? `<small>+${score - 5}</small>` : ''}</span>`;
}
function renderScores() {
  const players = game?.players ?? NAMES.map((name, id) => ({ name, id, score: 0, bid: null, won: 0 }));
  $('#score-rows').innerHTML = players.map(p => `<div class="score-row ${p.out ? 'eliminated' : ''} ${game && ['bidding', 'playing'].includes(game.phase) && game.turn === p.id ? 'current' : ''}"><span class="score-avatar">${portrait(p.id)}</span><div class="score-name">${p.name}${p.id === 0 ? '<small>É VOCÊ</small>' : ''}${p.out ? '<small>FORA DA MESA</small>' : ''}</div>${sticks(p.score)}<span class="score-number">${p.score}<small>/5</small></span></div>`).join('');
}
function roundTokens(player) {
  if (player.bid === null || player.out) return '';
  return `<div class="round-tokens"><span class="token-group" role="img" aria-label="Chamou ${player.bid}" title="Chamada: ${player.bid}"><small>CHAMOU</small><span class="bid-tally">${player.bid ? Array.from({length: player.bid}, () => '<i class="corn-kernel"></i>').join('') : '<span class="token-zero">–</span>'}</span></span><span class="token-group" role="img" aria-label="Fez ${player.won}" title="Vazas feitas: ${player.won}"><small>FEZ</small><span class="won-tally">${player.won ? Array.from({length: player.won}, () => '<i class="corn-kernel"></i>').join('') : '<span class="token-zero">–</span>'}</span></span></div>`;
}
function renderSeats() {
  const players = game?.players ?? NAMES.map((name, id) => ({ name, id, out: false, bid: null, won: 0, hand: [] }));
  $('#seats').innerHTML = players.map(p => {
    const isTurn = game && ['bidding', 'playing'].includes(game.phase) && game.turn === p.id;
    const showBlind = game?.size === 1 && game.phase === 'bidding' && p.id !== 0 && !p.out;
    const cards = p.out || p.id === 0 ? '' : showBlind ? cardHTML(p.hand[0], { small: true }) : `<div class="mini-hand">${Array.from({ length: game ? p.hand.length : 3 }, (_, i) => `<span style="--i:${i};--hand-offset:${i - ((game ? p.hand.length : 3) - 1) / 2}"></span>`).join('')}</div>`;
    return `<div class="seat seat-${p.id} ${p.out ? 'out' : ''} ${isTurn ? 'is-turn' : ''}"><div class="player-hub">${cards}<div class="seat-person">${p.id === 0 ? '<span class="you-symbol">♣</span>' : portrait(p.id)}${isTurn ? '<span class="turn-dot"></span>' : ''}</div></div><span class="seat-name">${p.name}${p.id === 0 ? ' <small>(você)</small>' : ''}</span><span class="seat-info">${p.out ? 'TÁ FORA' : p.bid === null ? (isTurn ? 'fazendo a chamada…' : 'na mesa') : ''}</span>${roundTokens(p)}</div>`;
  }).join('');
}
function renderCenter() {
  if (!game) {
    $('#center').innerHTML = `<div class="welcome-center"><span class="table-kicker">CHEGA MAIS, PUXA UMA CADEIRA.</span><div class="welcome-cards">${cardHTML({ rank: 3, suit: 'espada' }, { index: 1 })}${cardHTML({ rank: 1, suit: 'copas' })}${cardHTML({ rank: 7, suit: 'ouro' }, { index: 1 })}</div><h2>Carta na mesa.<br>Chama e se vira.</h2><p>A turma já chegou. Só falta você chamar.</p></div>`;
    $('#human-hand').innerHTML = '';
    return;
  }
  const reveal = ['trickEnd', 'roundEnd', 'finished'].includes(game.phase);
  const title = game.phase === 'bidding' ? 'Hora das chamadas' : game.phase === 'finished' ? 'Fim de resenha' : `Mão ${game.trick} de ${game.size}`;
  $('#center').innerHTML = `<div class="round-pill">RODADA ${String(game.round).padStart(2, '0')} <span>·</span> ${game.size === 1 ? 'ÀS CEGAS' : `${game.size} CARTAS`}</div><div class="vira-zone"><span class="table-label">MONTE</span><div class="deck-and-vira"><div class="deck-stack" aria-label="Monte de cartas">${cardHTML(game.vira, { back: true, small: true })}</div>${cardHTML(game.vira, { small: true })}</div></div><div class="trick-title">${title}</div><div class="played-cards">${game.plays.map(p => `<div class="played played-${p.player} ${reveal && game.trickWinner === p.player ? 'winner' : ''}">${cardHTML(p.card, { small: true, index: p.player })}<span>${NAMES[p.player]}${reveal && game.trickWinner === p.player ? ' ✦' : ''}</span></div>`).join('')}</div><div id="table-bids" class="table-bids" aria-live="polite"></div>${game.phase === 'trickEnd' ? `<div class="trick-result">${game.trickWinner === null ? 'empardou, ninguem fez' : `${NAMES[game.trickWinner]} ganhou a mão!`}</div>` : ''}`;
  const p = game.players[0];
  if (!p.out && !p.hand.length) { $('#human-hand').innerHTML = ''; return; }
  $('#human-hand').innerHTML = p.out ? '<span class="spectator-label">Você está acompanhando a mesa.</span>' : `<div class="hand-label">${game.size === 1 && !reveal ? 'SUA CARTA · SÓ OS OUTROS VEEM' : 'SUA MÃO'}</div><div class="hand-cards">${p.hand.map((c, i) => cardHTML(c, { back: game.size === 1 && !reveal, playable: game.phase === 'playing' && game.turn === 0 && p.hand.length > 1, index: i, fanPosition: i - (p.hand.length - 1) / 2 })).join('')}</div>`;
}
function settingsHTML() {
  return `<div class="section-title"><h2>Regras da casa</h2><span>VOCÊ MANDA</span></div><p class="muted">Combine antes. Reclame depois.</p><label class="setting"><span>Não pode fechar a soma<small>O último não pode igualar o total de vazas.</small></span><input type="checkbox" id="forbidSum" ${options.forbidSum ? 'checked' : ''}><span class="toggle"></span></label><label class="setting"><span>Segunda maior ganha<small>Se a maior empatar, a próxima disputa.</small></span><input type="checkbox" id="secondWins" ${options.secondWins ? 'checked' : ''}><span class="toggle"></span></label><div class="progression-setting"><span>Depois de 6 cartas…</span><div class="segmented"><button class="${options.progression === 'descending' ? 'selected' : ''}" data-progression="descending">Desce até 1</button><button class="${options.progression === 'reset' ? 'selected' : ''}" data-progression="reset">Volta para 1</button></div></div><button id="start-game" class="primary full">Bora jogar <span>${arrow}</span></button><p class="setup-note"><i class="status-dot"></i> Você + 5 bots · sem pressa, sem aposta</p>`;
}
function renderBottom() {
  if (!game) { $('#sidebar-bottom').innerHTML = settingsHTML(); return; }
  $('#sidebar-bottom').innerHTML = `<div class="section-title"><h2>Conversa de mesa</h2><span>AO VIVO</span></div><div class="game-log">${game.log.slice(-5).map((l, i) => `<p class="${i === Math.min(game.log.length, 5) - 1 ? 'latest' : ''}">${l}</p>`).join('')}</div><div class="house-summary"><span>REGRAS COMBINADAS</span><p>${game.options.forbidSum ? 'Soma proibida' : 'Soma livre'} · ${game.options.secondWins ? 'Segunda maior ganha' : 'Empate sem vencedor'} · ${game.options.progression === 'reset' ? '6 → 1' : '6 → 5 → … → 1'}</p></div><button class="secondary full" id="new-game">Nova mesa <span>${arrow}</span></button>`;
}
function renderActions() {
  $('#action-panel').hidden = game?.phase === 'bidding';
  if (!game) {
    $('#action-panel').innerHTML = '<div class="action-icon">✳</div><div><h3>Senta e chama.</h3><p>Ajusta as regras e bora.</p></div><span class="handwritten">boa sorte, viu?</span>';
    return;
  }
  const phase = game.phase;
  let html;
  if (phase === 'bidding') {
    const allowed = allowedBids(game);
    $('#table-bids').innerHTML = game.turn === 0
      ? `<span class="eyebrow">SUA CHAMADA</span><h3>Quantas você faz?</h3><div class="bid-buttons">${Array.from({ length: game.size + 1 }, (_, n) => `<button class="bid-button" data-bid="${n}" ${allowed.includes(n) ? '' : 'disabled title="Esta chamada fecharia a soma de vazas"'}>${n}</button>`).join('')}</div><p>chama direito dps ve se acerta</p>`
      : `<span class="eyebrow">CHAMADAS</span><h3>${NAMES[game.turn]} está chamando…</h3><p>chama direito dps ve se acerta</p>`;
    $('#action-panel').innerHTML = '';
    return;
  } else if (phase === 'playing') {
    const humanTurn = game.turn === 0;
    html = `<div class="action-icon ${humanTurn ? '' : 'thinking'}">${humanTurn ? '↟' : '✳'}</div><div><span class="eyebrow">${humanTurn ? 'SUA VEZ' : 'A MESA TÁ GIRANDO'}</span><h3>${humanTurn ? game.players[0].hand.length === 1 ? 'Última carta. A mesa come sozinha.' : 'Escolha uma carta da sua mão.' : `${NAMES[game.turn]} ${phase === 'bidding' ? 'está pensando na chamada…' : 'está escolhendo a carta…'}`}</h3><p>${humanTurn ? `Você chamou ${game.players[0].bid} e já fez ${game.players[0].won}.` : game.players[0].out ? 'Você caiu, mas pode acompanhar até o fim.' : 'Vai preparando a desculpa.'}</p></div>`;
  } else if (phase === 'trickEnd') {
    html = `<div class="action-icon">${game.trickWinner === null ? '=' : '✦'}</div><div><h3>${game.trickWinner === null ? 'empardou, ninguem fez' : `${NAMES[game.trickWinner]} ganhou a mão.`}</h3><p>${game.trickWinner === null ? `${NAMES[game.leader]} volta a sair.` : 'Uma a mais nas mãos feitas.'}</p></div><span class="auto-settle">${game.trick === game.size ? 'Fechando a conta…' : 'Recolhendo as cartas…'}</span>`;
  } else {
    const finished = phase === 'finished';
    const champion = game.champion;
    const takers = game.result.filter(r => r.penalty > 0);
    const takenSummary = takers.length ? takers.map(r => `${NAMES[r.id]} tomou ${r.penalty}`).join(', ') + '.' : 'Ninguém tomou nada.';
    html = `<div class="round-summary"><div><span class="eyebrow">${finished ? 'A ÚLTIMA CADEIRA' : `RODADA ${game.round} · A CONTA CHEGOU`}</span><h3>${finished ? champion === null ? 'Todo mundo caiu. Essa foi boa.' : `${NAMES[champion]} ${champion === 0 ? 'venceu' : 'venceu'} a partida!` : game.eliminated.length ? `${game.eliminated.map(id => NAMES[id]).join(', ')} ${game.eliminated.length === 1 ? 'caiu' : 'caíram'} fora.` : 'Palpite dado, palito contado.'}</h3><p>${finished ? 'Já pode pedir a revanche.' : game.eliminated.length ? 'A próxima começa com uma carta às cegas.' : 'Quem acertou a chamada escapou dos palitos.'}</p></div><p class="taken-summary">${takenSummary}</p><div class="result-chips">${game.result.map(r => `<span>${NAMES[r.id]} <b>${r.penalty ? `+${r.penalty}` : '✓'}</b></span>`).join('')}</div></div>${finished ? '<button class="primary" id="replay">Jogar de novo <span>→</span></button>' : '<span class="auto-settle">Próxima rodada em instantes…</span>'}`;
  }
  $('#action-panel').innerHTML = html;
}
function render() {
  if (game?.phase !== 'trickEnd') $('#table').classList.remove('collecting');
  $('#table').classList.toggle('cards-on-table', !!game && game.phase !== 'bidding');
  renderScores(); renderSeats(); renderCenter(); renderBottom(); renderActions();
  $('#table-status').textContent = !game ? 'Seis lugares. Nenhum santo.' : `${active(game).length} na mesa · ${game.size === 1 ? 'rodada às cegas' : `${game.size} cartas por jogador`}`;
}
function tickSound() {
  if (!sound) return;
  try {
    audio ??= new AudioContext();
    const osc = audio.createOscillator(), gain = audio.createGain();
    osc.connect(gain); gain.connect(audio.destination); osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, audio.currentTime); osc.frequency.exponentialRampToValueAtTime(95, audio.currentTime + .08);
    gain.gain.setValueAtTime(.055, audio.currentTime); gain.gain.exponentialRampToValueAtTime(.001, audio.currentTime + .1);
    osc.start(); osc.stop(audio.currentTime + .1);
  } catch {}
}
function collectCards() {
  const target = game.trickWinner === null ? $('.deck-stack') : $(`.seat-${game.trickWinner} .seat-person`);
  const destination = target.getBoundingClientRect();
  document.querySelectorAll('.played').forEach((card, index) => {
    const origin = card.getBoundingClientRect();
    card.style.setProperty('--collect-x', `${destination.left + destination.width / 2 - origin.left - origin.width / 2}px`);
    card.style.setProperty('--collect-y', `${destination.top + destination.height / 2 - origin.top - origin.height / 2}px`);
    card.style.setProperty('--collect-delay', `${index * 30}ms`);
  });
  $('#table').classList.add('collecting');
}
function schedule() {
  clearTimeout(timer);
  if (game?.phase === 'roundEnd') {
    const currentGame = game;
    timer = setTimeout(() => {
      if (game !== currentGame || game.phase !== 'roundEnd') return;
      advanceRound(game); update();
    }, 3500);
    return;
  }
  if (game?.phase === 'trickEnd') {
    const currentGame = game;
    timer = setTimeout(() => {
      if (game !== currentGame || game.phase !== 'trickEnd') return;
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
        advanceTrick(game); update(); return;
      }
      collectCards();
      timer = setTimeout(() => {
        if (game !== currentGame || game.phase !== 'trickEnd') return;
        advanceTrick(game); update();
      }, 700);
    }, 1600);
    return;
  }
  if (!game || !['bidding', 'playing'].includes(game.phase)) return;
  if (game.turn === 0 && !(game.phase === 'playing' && game.players[0].hand.length === 1)) return;
  timer = setTimeout(() => {
    if (game.phase === 'bidding') bid(game, game.turn, botBid(game, game.turn));
    else { play(game, game.turn, game.players[game.turn].hand.length === 1 ? game.players[game.turn].hand[0].id : botCard(game, game.turn)); tickSound(); }
    render(); schedule();
  }, 1400 + Math.random() * 600);
}
function update() { render(); schedule(); }
function saveOptions() { try { localStorage.setItem('fodinha-rules', JSON.stringify(options)); } catch {} }
document.addEventListener('change', e => {
  if (e.target.id === 'forbidSum' || e.target.id === 'secondWins') { options[e.target.id] = e.target.checked; saveOptions(); }
});
document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b || b.disabled) return;
  if (b.dataset.close) { $(`#${b.dataset.close}`).close(); return; }
  if (b.dataset.progression) { options.progression = b.dataset.progression; saveOptions(); renderBottom(); return; }
  if (b.id === 'rules-button') { $('#rules-dialog').showModal(); return; }
  if (b.id === 'sound-button') {
    sound = !sound; b.innerHTML = sound ? '♪' : '♪<span class="sound-off">/</span>';
    b.setAttribute('aria-label', sound ? 'Desativar sons' : 'Ativar sons'); b.title = b.getAttribute('aria-label'); tickSound(); return;
  }
  if (b.id === 'new-game' || b.id === 'replay') { $('#new-dialog').showModal(); return; }
  if (b.id === 'confirm-new') { clearTimeout(timer); game = null; $('#new-dialog').close(); update(); return; }
  if (b.id === 'start-game') { game = createGame(options); update(); return; }
  if (b.dataset.bid !== undefined && game?.phase === 'bidding' && game.turn === 0) { bid(game, 0, Number(b.dataset.bid)); update(); return; }
  if (b.dataset.card && game?.phase === 'playing' && game.turn === 0) { play(game, 0, b.dataset.card); tickSound(); update(); return; }
});
render();

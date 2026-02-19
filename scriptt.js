'use strict';
const DIFFICULTY = {
  easy:   { duration: 30, minUp: 900,  maxUp: 1800, maxActive: 2, points: 10 },
  medium: { duration: 30, minUp: 600,  maxUp: 1200, maxActive: 3, points: 15 },
  hard:   { duration: 30, minUp: 400,  maxUp: 800,  maxActive: 4, points: 20 }
};
const GOLDEN_CHANCE = 0.12;       
const GOLDEN_BONUS  = 50;
const COMBO_THRESHOLD = 3;        
const RING_CIRC = 263.9;          
let state = {
  running:   false,
  score:     0,
  streak:    0,
  bestStreak:0,
  hits:      0,
  timeLeft:  30,
  difficulty:'medium',
  timerId:   null,
  moleTimers:[],
  hiScore:   0
};
const $ = id => document.getElementById(id);
const screens     = { start: $('startScreen'), game: $('gameScreen'), over: $('gameOverScreen') };
const scoreEl     = $('score');
const streakEl    = $('streak');
const timerText   = $('timerText');
const timerRing   = $('timerRing');
const progressBar = $('progressBar');
const moles       = [...document.querySelectorAll('.mole')];
const hitOverlay  = $('hitOverlay');
const comboBanner = $('comboBanner');
const popupsWrap  = $('popupsContainer');
function showScreen(next) {
  const current = Object.values(screens).find(s => !s.classList.contains('hidden'));
  if (current) {
    current.classList.add('fade-out');
    setTimeout(() => {
      current.classList.add('hidden');
      current.classList.remove('fade-out');
      revealScreen(next);
    }, 350);
  } else {
    revealScreen(next);
  }
}
function revealScreen(screen) {
  screen.classList.remove('hidden');
  screen.style.animation = 'none';
  requestAnimationFrame(() => {
    screen.style.animation = '';
  });
}
document.querySelectorAll('.diff-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.diff-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    state.difficulty = btn.dataset.diff;
  });
});
$('startBtn').addEventListener('click', startGame);
$('playAgainBtn').addEventListener('click', startGame);
$('menuBtn').addEventListener('click', () => showScreen(screens.start));
$('quitBtn').addEventListener('click', endGame);
function startGame() {
  const cfg = DIFFICULTY[state.difficulty];
  Object.assign(state, {
    running:    true,
    score:      0,
    streak:     0,
    bestStreak: 0,
    hits:       0,
    timeLeft:   cfg.duration
  });
  updateScore(0, true);
  updateStreak(0, true);
  timerText.textContent = cfg.duration;
  timerRing.style.strokeDashoffset = 0;
  timerRing.classList.remove('danger');
  progressBar.style.width = '100%';
  progressBar.classList.remove('danger');
  hideComboBanner();
  clearAllMoles();
  showScreen(screens.game);
  setTimeout(() => {
    startTimer();
    scheduleMoles();
  }, 400);
}
function startTimer() {
  const cfg = DIFFICULTY[state.difficulty];
  const total = cfg.duration;
  state.timerId = setInterval(() => {
    state.timeLeft--;
    timerText.textContent = state.timeLeft;
    const pct = state.timeLeft / total;
    timerRing.style.strokeDashoffset = RING_CIRC * (1 - pct);
    progressBar.style.width = (pct * 100) + '%';
    if (state.timeLeft <= 10) {
      timerRing.classList.add('danger');
      progressBar.classList.add('danger');
      timerText.style.color = '#EF5350';
    }
    if (state.timeLeft <= 0) endGame();
  }, 1000);
}
function scheduleMoles() {
  if (!state.running) return;
  const cfg = DIFFICULTY[state.difficulty];
  const activeMoles = moles.filter(m => m.classList.contains('up'));
  if (activeMoles.length < cfg.maxActive) {
    popUpRandomMole();
  }
  const delay = rand(300, 700);
  setTimeout(scheduleMoles, delay);
}
function popUpRandomMole() {
  const cfg = DIFFICULTY[state.difficulty];
  const downMoles = moles.filter(m => !m.classList.contains('up') && !m.classList.contains('whacked'));
  if (!downMoles.length) return;
  const mole = downMoles[Math.floor(Math.random() * downMoles.length)];
  const isGolden = Math.random() < GOLDEN_CHANCE;
  mole.dataset.golden = isGolden;
  if (isGolden) mole.classList.add('golden-active');
  mole.classList.add('up');
  const upTime = rand(cfg.minUp, cfg.maxUp);
  const timer = setTimeout(() => bringDown(mole), upTime);
  state.moleTimers.push(timer);
}
function bringDown(mole) {
  if (!mole.classList.contains('up') || mole.classList.contains('whacked')) return;
  mole.classList.remove('up', 'golden-active');
  mole.dataset.golden = false;
  mole.style.transform = 'translateY(110%)';
  setTimeout(() => { mole.style.transform = ''; }, 50);
}
moles.forEach(mole => {
  mole.addEventListener('click', e => handleWhack(mole, e));
  mole.addEventListener('touchstart', e => { e.preventDefault(); handleWhack(mole, e.changedTouches[0]); }, { passive: false });
});
function handleWhack(mole, evt) {
  if (!state.running || !mole.classList.contains('up') || mole.classList.contains('whacked')) return;
  const isGolden = mole.dataset.golden === 'true';
  const cfg = DIFFICULTY[state.difficulty];
  const pts = isGolden ? GOLDEN_BONUS : cfg.points;
  mole.classList.add('whacked');
  mole.classList.remove('up', 'golden-active');
  state.score += pts;
  state.hits++;
  state.streak++;
  if (state.streak > state.bestStreak) state.bestStreak = state.streak;
  updateScore(state.score);
  updateStreak(state.streak);
  checkCombo(state.streak);
  spawnPopup(evt, `+${pts}`, isGolden ? 'golden' : '');
  hitOverlay.classList.remove('flash');
  requestAnimationFrame(() => hitOverlay.classList.add('flash'));
  setTimeout(() => {
    mole.classList.remove('whacked');
    mole.style.transform = 'translateY(110%)';
    setTimeout(() => { mole.style.transform = ''; }, 50);
  }, 400);
}
function updateScore(val, silent) {
  scoreEl.textContent = val;
  if (!silent) bump(scoreEl);
}
function updateStreak(val, silent) {
  streakEl.textContent = val;
  if (!silent) bump(streakEl);
}
function bump(el) {
  el.classList.remove('bump');
  requestAnimationFrame(() => el.classList.add('bump'));
  el.addEventListener('animationend', () => el.classList.remove('bump'), { once: true });
}
let comboHideTimer = null;
function checkCombo(streak) {
  if (streak >= COMBO_THRESHOLD) {
    $('comboCount').textContent = streak;
    comboBanner.classList.remove('hidden');
    clearTimeout(comboHideTimer);
    comboHideTimer = setTimeout(hideComboBanner, 1500);
  }
}
function hideComboBanner() { comboBanner.classList.add('hidden'); }
function spawnPopup(evt, text, cls) {
  const popup = document.createElement('span');
  popup.className = 'score-popup' + (cls ? ' ' + cls : '');
  popup.textContent = text;
  const field = document.querySelector('.game-field');
  const rect  = field.getBoundingClientRect();
  const x = (evt.clientX || evt.pageX) - rect.left;
  const y = (evt.clientY || evt.pageY) - rect.top - 20;
  popup.style.left = x + 'px';
  popup.style.top  = y + 'px';
  popupsWrap.appendChild(popup);
  popup.addEventListener('animationend', () => popup.remove());
}
function endGame() {
  state.running = false;
  clearInterval(state.timerId);
  state.moleTimers.forEach(clearTimeout);
  state.moleTimers = [];
  clearAllMoles();
  hideComboBanner();  const isNew = state.score > state.hiScore;
  if (isNew) {
    state.hiScore = state.score;
    try { localStorage.setItem('wam_hi', state.hiScore); } catch(e) {}
  }
  $('finalScore').textContent  = state.score;
  $('finalHits').textContent   = state.hits;
  $('finalStreak').textContent = state.bestStreak;
  $('finalHiScore').textContent= state.hiScore;
  $('hiScoreStart').textContent= state.hiScore;
  $('newRecord').classList.toggle('hidden', !isNew);
  showScreen(screens.over);
}
function clearAllMoles() {
  moles.forEach(m => {
    m.classList.remove('up', 'whacked', 'golden-active');
    m.style.transform = 'translateY(110%)';
    setTimeout(() => { m.style.transform = ''; }, 100);
  });
}
function rand(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function spawnParticles() {
  const container = $('bgParticles');
  const colors = ['#3D8B37','#FFD600','#FF5722','#5CBF56','#FFAA00'];
  for (let i = 0; i < 20; i++) {
    const span = document.createElement('span');
    const size = rand(6, 22);
    span.style.cssText = `
      width: ${size}px; height: ${size}px;
      left: ${Math.random()*100}%;
      background: ${colors[rand(0, colors.length - 1)]};
      animation-duration: ${rand(8, 18)}s;
      animation-delay: -${Math.random()*18}s;
    `;
    container.appendChild(span);
  }
}
spawnParticles();
(function loadHiScore() {
  try {
    const saved = parseInt(localStorage.getItem('wam_hi')) || 0;
    state.hiScore = saved;
    $('hiScoreStart').textContent = saved;
  } catch(e) {}
})();
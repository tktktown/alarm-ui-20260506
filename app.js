const STORAGE_KEY = 'alarms_v1';

let alarms = loadAlarms();
let ringingId = null;
let audioCtx = null;
let ringingNodes = [];

function loadAlarms() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveAlarms() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(alarms));
}

function getAudioCtx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  return audioCtx;
}

function playBeep() {
  const ctx = getAudioCtx();

  function beepOnce(startTime) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, startTime);
    gain.gain.setValueAtTime(0, startTime);
    gain.gain.linearRampToValueAtTime(0.4, startTime + 0.05);
    gain.gain.linearRampToValueAtTime(0, startTime + 0.3);
    osc.start(startTime);
    osc.stop(startTime + 0.35);
    ringingNodes.push(osc);
  }

  const now = ctx.currentTime;
  for (let i = 0; i < 3; i++) beepOnce(now + i * 0.5);
}

function stopSound() {
  ringingNodes.forEach(n => { try { n.stop(); } catch {} });
  ringingNodes = [];
}

function ringRepeat() {
  if (ringingId !== null) {
    playBeep();
    setTimeout(() => { if (ringingId !== null) ringRepeat(); }, 2000);
  }
}

function triggerAlarm(alarm) {
  ringingId = alarm.id;
  const overlay = document.getElementById('alarm-overlay');
  document.getElementById('overlay-time').textContent = alarm.time;
  document.getElementById('overlay-label').textContent = alarm.label || '';
  overlay.classList.remove('hidden');

  document.querySelectorAll(`.alarm-item[data-id="${alarm.id}"]`)
    .forEach(el => el.classList.add('ringing'));

  ringRepeat();
}

function dismissAlarm() {
  stopSound();
  ringingId = null;
  document.getElementById('alarm-overlay').classList.add('hidden');
  document.querySelectorAll('.alarm-item.ringing').forEach(el => el.classList.remove('ringing'));
}

function renderAlarms() {
  const list = document.getElementById('alarm-list');
  const empty = document.getElementById('empty-message');
  list.innerHTML = '';

  if (alarms.length === 0) {
    empty.style.display = '';
    return;
  }
  empty.style.display = 'none';

  alarms.forEach(alarm => {
    const li = document.createElement('li');
    li.className = 'alarm-item' + (alarm.enabled ? '' : ' off');
    li.dataset.id = alarm.id;

    li.innerHTML = `
      <span class="alarm-time-text">${alarm.time}</span>
      <span class="alarm-label-text">${escapeHtml(alarm.label)}</span>
      <label class="toggle" aria-label="ON/OFF">
        <input type="checkbox" ${alarm.enabled ? 'checked' : ''}>
        <span class="toggle-slider"></span>
      </label>
      <button class="btn-delete" aria-label="削除">✕</button>
    `;

    li.querySelector('input[type=checkbox]').addEventListener('change', e => {
      alarm.enabled = e.target.checked;
      li.classList.toggle('off', !alarm.enabled);
      saveAlarms();
    });

    li.querySelector('.btn-delete').addEventListener('click', () => {
      alarms = alarms.filter(a => a.id !== alarm.id);
      saveAlarms();
      renderAlarms();
    });

    list.appendChild(li);
  });
}

function escapeHtml(str) {
  return str.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

function updateClock() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  document.getElementById('current-time').textContent = `${hh}:${mm}:${ss}`;

  const dateStr = now.toLocaleDateString('ja-JP', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'short' });
  document.getElementById('current-date').textContent = dateStr;

  if (ringingId === null) {
    const currentHHMM = `${hh}:${mm}`;
    if (ss === '00') {
      const hit = alarms.find(a => a.enabled && a.time === currentHHMM);
      if (hit) triggerAlarm(hit);
    }
  }
}

document.getElementById('alarm-form').addEventListener('submit', e => {
  e.preventDefault();
  const time = document.getElementById('alarm-time').value;
  const label = document.getElementById('alarm-label').value.trim();
  if (!time) return;

  alarms.push({ id: Date.now(), time, label, enabled: true });
  alarms.sort((a, b) => a.time.localeCompare(b.time));
  saveAlarms();
  renderAlarms();
  e.target.reset();
});

document.getElementById('dismiss-btn').addEventListener('click', dismissAlarm);

renderAlarms();
setInterval(updateClock, 1000);
updateClock();

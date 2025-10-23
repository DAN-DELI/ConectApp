// ConnectApp - demo (localStorage)
// Author: ChatGPT (adapted para tu proyecto ConnectApp)

// --- Config / intereses predeterminados ---
const DEFAULT_INTERESTS = [
  "Trotar","Cine","Música","Guitarra","Cafeterías","Viajar","Senderismo","Tecnología","Fotografía","Videojuegos"
];

// --- Utilidades ---
const $ = id => document.getElementById(id);
const qs = sel => document.querySelector(sel);

function uid(prefix='id') {
  return prefix + '_' + Math.random().toString(36).slice(2,9);
}

// --- Estado en memoria (sin servidor) ---
let state = {
  currentUser: null, // {user, name, desc, location, interests:[]}
  users: [], // lista de usuarios registrados
  events: [], // eventos
  messages: {} // chat por evento: messages[eventId] = [{from, text, at}]
};

// Cargar desde localStorage
function loadState(){
  const s = localStorage.getItem('connectapp_demo');
  if(s) {
    try {
      state = JSON.parse(s);
    } catch(e){
      console.warn('no se pudo parsear state', e);
    }
  } else {
    // seeds: crear un par de usuarios de ejemplo
    state.users = [
      { user:'alice', name:'Alice', desc:'Amante del café y la guitarra', location:'Bucaramanga', interests:['Guitarra','Cafeterías'] },
      { user:'carlos', name:'Carlos', desc:'Me gusta trotar los sábados', location:'Bucaramanga', interests:['Trotar','Senderismo'] }
    ];
  }
}
function saveState(){ localStorage.setItem('connectapp_demo', JSON.stringify(state)); }

// --- Inicialización UI ---
function initUI(){
  // generar chips de intereses
  const container = $('interests-list');
  DEFAULT_INTERESTS.forEach(i=>{
    const btn = document.createElement('div');
    btn.className = 'chip';
    btn.textContent = i;
    btn.dataset.interest = i;
    btn.addEventListener('click', ()=> btn.classList.toggle('selected'));
    container.appendChild(btn);
  });

  // botonoes nav
  $('btn-home').onclick = ()=> showView('home');
  $('btn-profile').onclick = ()=> showView('profile');
  $('btn-events').onclick = ()=> showView('events');
  $('btn-logout').onclick = logout;

  // forms
  $('register-form').addEventListener('submit', onRegister);
  $('login-form').addEventListener('submit', onLogin);
  $('btn-guest').addEventListener('click', ()=> { state.currentUser = {user:'guest', name:'Invitado', guest:true}; updateUI(); });

  $('profile-form').addEventListener('submit', onSaveProfile);
  $('create-event-form').addEventListener('submit', onCreateEvent);

  // chat modal
  document.querySelector('.close-chat').addEventListener('click', ()=> $('chat-modal').classList.add('hidden'));
  $('chat-send').addEventListener('click', onSendChat);

  renderEventsList();
  updateUI();
}

// --- Views ---
function showView(v){
  $('home-view').classList.toggle('hidden', v!=='home');
  $('profile-view').classList.toggle('hidden', v!=='profile');
  $('events-view').classList.toggle('hidden', v!=='events');
  // info always visible
}

// --- Auth handlers ---
function onRegister(e){
  e.preventDefault();
  const name = $('reg-name').value.trim();
  const user = $('reg-user').value.trim();
  const pass = $('reg-pass').value; // demo: no encriptar

  if(state.users.find(u=>u.user===user)){
    alert('El usuario ya existe.');
    return;
  }
  const newUser = { user, name, pass, desc:'', location:'', interests:[] };
  state.users.push(newUser);
  state.currentUser = { user, name };
  saveState();
  alert('Cuenta creada. Completa tu perfil para obtener mejores recomendaciones.');
  updateUI();
  showView('profile');
}

function onLogin(e){
  e.preventDefault();
  const user = $('login-user').value.trim();
  const pass = $('login-pass').value;
  const u = state.users.find(x=>x.user===user && x.pass===pass);
  if(!u){ alert('Usuario o contraseña incorrectos'); return; }
  state.currentUser = { user: u.user, name: u.name };
  updateUI();
  showView('profile');
}

function logout(){
  state.currentUser = null;
  updateUI();
  showView('home');
}

// --- Perfil ---
function onSaveProfile(e){
  e.preventDefault();
  if(!state.currentUser || state.currentUser.guest){ alert('Los invitados no pueden guardar perfil.'); return; }
  const desc = $('profile-desc').value.trim();
  const location = $('profile-location').value.trim();
  const selected = Array.from(document.querySelectorAll('#interests-list .chip.selected')).map(n=>n.dataset.interest);

  // actualizar usuario en state.users
  let u = state.users.find(x=>x.user===state.currentUser.user);
  if(!u){
    // por si no existía (registro rápido)
    u = { user: state.currentUser.user, name: state.currentUser.name || state.currentUser.user, pass:'', desc:'', location:'', interests:[] };
    state.users.push(u);
  }
  u.desc = desc;
  u.location = location;
  u.interests = selected;
  saveState();
  alert('Perfil guardado.');
  renderRecommendations();
}

// --- Recomendaciones ---
function similarityScore(a, b){
  if(!a || !b) return 0;
  // coincidencia por intereses (peso mayor) + ubicacion
  const intersA = new Set(a.interests || []);
  const intersB = new Set(b.interests || []);
  let common = 0;
  intersA.forEach(i=>{ if(intersB.has(i)) common++; });
  const interestScore = common;
  const locScore = (a.location && b.location && a.location.toLowerCase() === b.location.toLowerCase()) ? 1 : 0;
  return interestScore * 2 + locScore;
}

function renderRecommendations(){
  const container = $('recommendations');
  container.innerHTML = '';
  if(!state.currentUser) return container.innerHTML = '<p>Inicia sesión para ver coincidencias.</p>';
  if(state.currentUser.guest) return container.innerHTML = '<p>Invitado: no hay recomendaciones.</p>';

  const me = state.users.find(x=>x.user===state.currentUser.user);
  if(!me) return container.innerHTML = '<p>Completa tu perfil para recibir recomendaciones.</p>';
  if((me.interests || []).length===0) return container.innerHTML = '<p>Añade intereses para obtener recomendaciones.</p>';

  const others = state.users.filter(u=>u.user !== me.user);
  const scored = others.map(o=>({u:o, score: similarityScore(me,o)})).filter(s=>s.score>0).sort((a,b)=>b.score-a.score);
  if(scored.length===0) return container.innerHTML = '<p>No se encontraron coincidencias por ahora.</p>';

  scored.forEach(s=>{
    const box = document.createElement('div');
    box.className = 'recommend-card';
    box.innerHTML = `<strong>${s.u.name} (${s.u.user})</strong>
      <div class="meta">${s.u.location || 'Ubicación desconocida'} · Intereses: ${(s.u.interests||[]).join(', ')}</div>
      <div>Score: ${s.score}</div>
      <div style="margin-top:6px">
        <button onclick="viewProfilePopup('${s.u.user}')">Ver perfil</button>
      </div>`;
    container.appendChild(box);
  });
}

window.viewProfilePopup = function(userId){
  const u = state.users.find(x=>x.user===userId);
  if(!u) return alert('Usuario no encontrado');
  alert(`${u.name} (${u.user})\n\n${u.desc || '(sin descripción)'}\n\nUbicación: ${u.location || '-'}\nIntereses: ${(u.interests||[]).join(', ')}`);
};

// --- Eventos ---
function onCreateEvent(e){
  e.preventDefault();
  if(!state.currentUser || state.currentUser.guest){ alert('Inicia sesión para crear eventos.'); return; }

  const title = $('event-title').value.trim();
  const desc = $('event-desc').value.trim();
  const location = $('event-location').value.trim();
  const date = $('event-date').value;
  const limit = parseInt($('event-limit').value) || 0;
  const budget = $('event-budget').value.trim();

  const ev = {
    id: uid('ev'),
    title, desc, location, date, limit, budget: budget || null,
    owner: state.currentUser.user,
    participants: [state.currentUser.user],
    createdAt: new Date().toISOString()
  };
  state.events.push(ev);
  state.messages[ev.id] = [];
  saveState();
  renderEventsList();
  alert('Evento creado.');
  $('create-event-form').reset();
}

function renderEventsList(){
  const c = $('events-list');
  c.innerHTML = '';
  if(state.events.length===0) return c.innerHTML = '<p>No hay eventos aún.</p>';
  state.events.slice().reverse().forEach(ev=>{
    const div = document.createElement('div');
    div.className = 'event';
    const owner = state.users.find(u=>u.user===ev.owner);
    div.innerHTML = `<strong>${ev.title}</strong>
      <div class="meta">${ev.location || '---'} · ${ev.date || 'Fecha no definida'} · creado por ${owner ? owner.name : ev.owner}</div>
      <div>${ev.desc || ''}</div>
      <div style="margin-top:8px">Asistentes: ${ev.participants.length}${ev.limit? ' / ' + ev.limit : ''} ${ev.budget ? '· Presupuesto: ' + ev.budget : ''}</div>
      <div style="margin-top:8px">
        ${canJoin(ev) ? `<button onclick="joinEvent('${ev.id}')">Unirse</button>` : ''}
        <button onclick="openChat('${ev.id}')">Chat</button>
      </div>`;
    c.appendChild(div);
  });
}

function canJoin(ev){
  if(!state.currentUser || state.currentUser.guest) return false;
  if(ev.participants.includes(state.currentUser.user)) return false;
  if(ev.limit && ev.participants.length >= ev.limit) return false;
  return true;
}

window.joinEvent = function(evId){
  const ev = state.events.find(x=>x.id===evId);
  if(!ev) return alert('Evento no encontrado');
  if(!canJoin(ev)) return alert('No puedes unirte a este evento.');
  ev.participants.push(state.currentUser.user);
  saveState();
  renderEventsList();
  alert('Te uniste al evento.');
}

// --- Chat por evento (local) ---
let activeChatEvent = null;
function openChat(evId){
  activeChatEvent = evId;
  const ev = state.events.find(x=>x.id===evId);
  $('chat-title').textContent = `Chat — ${ev.title}`;
  $('chat-modal').classList.remove('hidden');
  renderChatMessages();
}

function renderChatMessages(){
  const box = $('chat-messages');
  box.innerHTML = '';
  const msgs = state.messages[activeChatEvent] || [];
  msgs.forEach(m=>{
    const row = document.createElement('div');
    row.className = 'chat-row';
    const who = document.createElement('div');
    who.className = 'who';
    who.textContent = `${m.from} · ${new Date(m.at).toLocaleString()}`;
    const txt = document.createElement('div');
    txt.textContent = m.text;
    row.appendChild(who);
    row.appendChild(txt);
    box.appendChild(row);
  });
  box.scrollTop = box.scrollHeight;
}

function onSendChat(){
  const text = $('chat-text').value.trim();
  if(!text) return;
  if(!state.currentUser || state.currentUser.guest) return alert('Inicia sesión para chatear.');
  if(!activeChatEvent) return;
  const m = { from: state.currentUser.user, text, at: new Date().toISOString() };
  if(!state.messages[activeChatEvent]) state.messages[activeChatEvent] = [];
  state.messages[activeChatEvent].push(m);
  saveState();
  $('chat-text').value = '';
  renderChatMessages();
}

// --- UI update / boot ---
function updateUI(){
  const isLogged = state.currentUser && !state.currentUser.guest;
  const isAny = !!state.currentUser;
  // toggle nav
  $('btn-profile').classList.toggle('hidden', !isAny);
  $('btn-events').classList.toggle('hidden', !isAny);
  $('btn-logout').classList.toggle('hidden', !isAny);

  // show nombre en header
  if(state.currentUser) {
    document.querySelector('header h1').textContent = `ConnectApp — ${state.currentUser.name || state.currentUser.user}`;
  } else {
    document.querySelector('header h1').textContent = 'ConnectApp (Demo)';
  }

  // si entró y tiene perfil, rellenar inputs del perfil
  if(state.currentUser && !state.currentUser.guest){
    const me = state.users.find(u=>u.user===state.currentUser.user);
    if(me){
      $('profile-desc').value = me.desc || '';
      $('profile-location').value = me.location || '';
      // marcar chips
      document.querySelectorAll('#interests-list .chip').forEach(ch=>{
        ch.classList.toggle('selected', (me.interests || []).includes(ch.dataset.interest));
      });
    }
  } else {
    // limpiar
    document.querySelectorAll('#interests-list .chip').forEach(ch=>ch.classList.remove('selected'));
    $('profile-desc').value = '';
    $('profile-location').value = '';
  }

  renderRecommendations();
  renderEventsList();
  saveState();
}

loadState();
initUI();

const { HOMESERVER_URL, BFF_URL, APP_HEADERS } = window.OWAPP_CONFIG;
let matrixToken = null;
let mxUserId = null;
let client = null;
let activeRoomId = null;

async function api(path, init = {}) {
  const res = await fetch(BFF_URL + path, {
    ...init,
    headers: {
      ...(init.headers || {}),
      ...APP_HEADERS
    }
  });
  if (!res.ok) throw new Error(await res.text());
  const ct = res.headers.get('content-type') || '';
  return ct.includes('application/json') ? res.json() : res.text();
}

async function getMatrixToken() {
  const j = await api('/auth/matrix/token', { method: 'POST' });
  matrixToken = j.accessToken;
  mxUserId = j.mxUserId;
}

function createClient() {
  client = matrixcs.createClient({ baseUrl: HOMESERVER_URL, accessToken: matrixToken, userId: mxUserId });
  client.startClient({ initialSyncLimit: 20 });
  client.on('sync', (state) => {
    if (state === 'PREPARED' || state === 'SYNCING') refreshRooms();
  });
  client.on('Room.timeline', () => {
    refreshRooms();
    if (activeRoomId) renderMessages(activeRoomId);
  });
}

function isDM(room) {
  try {
    const members = room.getJoinedMembers();
    return members.length <= 2;
  } catch { return false; }
}

function refreshRooms() {
  const roomsDiv = document.getElementById('rooms');
  roomsDiv.innerHTML = '';
  const rooms = client.getRooms()
    .filter(r => r.getMyMembership() === 'join')
    .filter(isDM)
    .sort((a,b) => (b.getLastActiveTimestamp() || 0) - (a.getLastActiveTimestamp() || 0));
  rooms.forEach(r => {
    const last = r.getLiveTimeline().getEvents().slice(-1)[0];
    const preview = last ? (last.getContent().body || last.getType()) : '…';
    const el = document.createElement('div');
    el.className = 'room' + (activeRoomId === r.roomId ? ' active' : '');
    el.innerHTML = `<div><strong>${r.name || r.roomId}</strong></div><div style="font-size:12px;opacity:.7">${preview}</div>`;
    el.onclick = () => { activeRoomId = r.roomId; refreshRooms(); renderMessages(activeRoomId); };
    roomsDiv.appendChild(el);
  });
}

function mxcToHttp(mxc) {
  if (!mxc) return '';
  const parts = mxc.replace('mxc://', '').split('/');
  return `${HOMESERVER_URL}/_matrix/media/v3/download/${parts[0]}/${parts[1]}`;
}

function renderMessages(roomId) {
  const room = client.getRoom(roomId);
  const messagesDiv = document.getElementById('messages');
  messagesDiv.innerHTML = '';
  if (!room) return;
  const events = room.getLiveTimeline().getEvents().filter(ev => ev.getType() === 'm.room.message');
  events.forEach(ev => {
    const c = ev.getContent();
    const isMine = ev.getSender() === client.getUserId();
    const wrap = document.createElement('div');
    wrap.className = 'msg' + (isMine ? ' me' : '');
    if (c.msgtype === 'm.image' && c.url) {
      const img = document.createElement('img');
      img.className = 'msg-img';
      img.src = mxcToHttp(c.url);
      wrap.appendChild(img);
    } else {
      const b = document.createElement('div');
      b.className = 'bubble ' + (isMine ? 'me' : 'other');
      b.textContent = c.body || '[message]';
      wrap.appendChild(b);
    }
    messagesDiv.appendChild(wrap);
  });
  messagesDiv.scrollTop = messagesDiv.scrollHeight;
}

async function sendText(roomId, text) {
  await fetch(BFF_URL + '/chat/send', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...APP_HEADERS,
      'x-matrix-access-token': matrixToken
    },
    body: JSON.stringify({ roomId, text })
  });
}

async function uploadImage(roomId, file) {
  const fd = new FormData();
  fd.set('roomId', roomId);
  fd.set('file', file);
  await fetch(BFF_URL + '/chat/image/upload', {
    method: 'POST',
    headers: { ...APP_HEADERS, 'x-matrix-access-token': matrixToken },
    body: fd
  });
}

async function openDemoDM() {
  const body = { buyerId: 'buyer-123', sellerId: 'seller-999', adId: 'ad-42' };
  const j = await fetch(BFF_URL + '/chat/open', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...APP_HEADERS,
      'x-matrix-access-token': matrixToken
    },
    body: JSON.stringify(body)
  }).then(r => r.json());
  activeRoomId = j.roomId;
  refreshRooms();
  renderMessages(activeRoomId);
}

document.addEventListener('DOMContentLoaded', async () => {
  await getMatrixToken();
  createClient();

  document.getElementById('btnContact').onclick = openDemoDM;

  document.getElementById('send').onclick = async () => {
    const textEl = document.getElementById('text');
    const t = textEl.value.trim();
    if (t && activeRoomId) {
      await sendText(activeRoomId, t);
      textEl.value = '';
    }
  };

  document.getElementById('file').onchange = async (e) => {
    const f = e.target.files[0];
    if (f && activeRoomId) {
      await uploadImage(activeRoomId, f);
      e.target.value = '';
    }
  };
});

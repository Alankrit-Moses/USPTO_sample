// static/js/app.js
const chatWindow = document.getElementById('chat-window');
const composer = document.getElementById('composer');
const textarea = document.getElementById('message');
const historyDiv = document.getElementById('history');

let conversations = [];
let currentId = null;

function newConversation() {
  currentId = crypto.randomUUID();
  conversations.push({ id: currentId, messages: [] });
  renderSidebar();
  renderChat();
}

function renderSidebar() {
  historyDiv.innerHTML = '';
  conversations.forEach(c => {
    const btn = document.createElement('button');
    btn.className = `block w-full text-left truncate px-2 py-1 rounded hover:bg-gray-700 ${c.id===currentId?'bg-gray-700':''}`;
    btn.textContent = c.messages[0]?.content.slice(0,30) || 'New chat';
    btn.onclick = () => { currentId = c.id; renderChat(); renderSidebar(); };
    historyDiv.appendChild(btn);
  });
}

function renderChat() {
  chatWindow.innerHTML = '';
  const convo = conversations.find(c => c.id === currentId);
  if (!convo) return;
  convo.messages.forEach(m => addMessageToDOM(m.role, m.content));
  chatWindow.scrollTop = chatWindow.scrollHeight;
}

function addMessageToDOM(role, text) {
  const wrapper = document.createElement('div');
  wrapper.className = 'flex';
  const bubble = document.createElement('div');
  bubble.className = `max-w-3xl px-4 py-3 rounded-2xl text-sm whitespace-pre-wrap ${role==='user'?'bg-emerald-600 ml-auto':'bg-gray-700 mr-auto'}`;
  bubble.textContent = text;
  wrapper.appendChild(bubble);
  chatWindow.appendChild(wrapper);
}

function addStreamingBubble() {
  const wrapper = document.createElement('div');
  wrapper.className = 'flex';
  const bubble = document.createElement('div');
  bubble.className = 'max-w-3xl px-4 py-3 rounded-2xl text-sm whitespace-pre-wrap bg-gray-700 mr-auto';
  const span = document.createElement('span');
  bubble.appendChild(span);
  wrapper.appendChild(bubble);
  chatWindow.appendChild(wrapper);
  return span; // we'll append tokens here
}

async function sendMessage(msg) {
  const convo = conversations.find(c => c.id === currentId);
  convo.messages.push({ role: 'user', content: msg });
  addMessageToDOM('user', msg);

  // WebSocket streaming
  const streamSpan = addStreamingBubble();
  const ws = new WebSocket(`ws://${window.location.host}/ws/chat`);
  ws.onopen = () => {
    ws.send(JSON.stringify({ message: msg, history: convo.messages }));
  };
  // When opening the socket:
  let thinkSpan, answerSpan;
  ws.onmessage = (ev) => {
    if (ev.data === "__END__") return finish();
    if (ev.data.startsWith("__ERROR__")) return showError(ev.data);

    const msg = JSON.parse(ev.data);

    if (msg.type === "start_think") {
      thinkSpan = addStreamingBubble({ thinking: true }); // style lighter/spinner
    } else if (msg.type === "think") {
      thinkSpan.textContent += msg.data;
    } else if (msg.type === "start_answer") {
      answerSpan = addStreamingBubble();
    } else if (msg.type === "answer") {
      answerSpan.textContent += msg.data;
    }
  };

}

composer.addEventListener('submit', (e) => {
  e.preventDefault();
  const msg = textarea.value.trim();
  if (!msg) return;
  textarea.value = '';
  sendMessage(msg);
});

document.getElementById('new-chat').onclick = newConversation;

// Initialize
newConversation();
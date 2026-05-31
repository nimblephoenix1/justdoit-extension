const todoInput = document.getElementById('todo-input');
const addBtn = document.getElementById('add-btn');
const todoList = document.getElementById('todo-list');
const sendToPhoneBtn = document.getElementById('send-to-phone-btn');
const receiveFromPhoneBtn = document.getElementById('receive-from-phone-btn');

// device IDs (hard-code or store in options)
const LAPTOP_ID = 'device-laptop-1';
const PHONE_ID = 'device-phone-1';

const API_BASE = 'http://192.168.5.227:3000'; // or 'https://your-server.com'

let todos = [];

// Render the list of todos into the popup
function renderTodos() {
  todoList.innerHTML = '';
  todos.forEach((task, i) => {
    const li = document.createElement('li');
    li.textContent = task;

    const delBtn = document.createElement('button');
    delBtn.textContent = '×';
    delBtn.style.marginLeft = '10px';
    delBtn.addEventListener('click', () => {
      todos.splice(i, 1);
      saveTodosLocal();
      renderTodos();
    });

    li.appendChild(delBtn);
    todoList.appendChild(li);
  });
}

// Save todos in Chrome local storage
function saveTodosLocal() {
  chrome.storage.local.set({ todos }, () => {
    // optionally sync to backend automatically
  });
}

// Load todos from Chrome local storage
function loadTodosLocal() {
  chrome.storage.local.get('todos', (data) => {
    if (Array.isArray(data.todos)) {
      todos = data.todos;
      renderTodos();
    }
  });
}

// Save todos to backend for a given deviceId
async function saveTodosToBackend(deviceId, list) {
  const res = await fetch(`${API_BASE}/api/todos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ deviceId, todos: list })
  });
  if (!res.ok) throw new Error('Failed to save');
}

// Load todos from backend for a given deviceId
async function loadTodosFromBackend(deviceId) {
  const res = await fetch(`${API_BASE}/api/todos/${encodeURIComponent(deviceId)}`);
  if (!res.ok) throw new Error('Failed to load');
  return res.json(); // returns array of tasks
}

// Only attach listeners if elements exist
if (todoInput && addBtn && todoList && sendToPhoneBtn && receiveFromPhoneBtn) {
  
  // Add a new todo
  addBtn.addEventListener('click', () => {
    const newTask = todoInput.value.trim();
    if (newTask) {
      todos.push(newTask);
      todoInput.value = '';
      saveTodosLocal();
      renderTodos();
    }
  });

  // Press Enter to add
  todoInput.addEventListener('keyup', (e) => {
    if (e.key === 'Enter') addBtn.click();
  });

  // Send current laptop list to backend, then copy to phone
  sendToPhoneBtn.addEventListener('click', async () => {
    try {
      await saveTodosToBackend(LAPTOP_ID, todos);

      await fetch(`${API_BASE}/api/copy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fromDeviceId: LAPTOP_ID,
          toDeviceId: PHONE_ID
        })
      });

      alert('Sent to phone.');
    } catch (e) {
      console.error(e);
      alert('Failed to send.');
    }
  });

  // Receive list from phone (copy phone -> laptop, then load)
  receiveFromPhoneBtn.addEventListener('click', async () => {
    try {
      await fetch(`${API_BASE}/api/copy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fromDeviceId: PHONE_ID,
          toDeviceId: LAPTOP_ID
        })
      });

      const list = await loadTodosFromBackend(LAPTOP_ID);
      if (Array.isArray(list)) {  // FIXED TYPO HERE
        todos = list;
        saveTodosLocal();
        renderTodos();
      }
      alert('Received from phone.');
    } catch (e) {
      console.error(e);
      alert('Failed to receive.');
    }
  });

  loadTodosLocal();
}
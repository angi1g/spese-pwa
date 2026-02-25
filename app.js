import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js';
import {
  getFirestore,
  collection,
  getDocs,
  query,
  orderBy,
  addDoc,
  where,
  deleteDoc
} from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js';

const STORAGE_KEY = 'spese-famiglia-expenses-v3';
const SESSION_KEY = 'spese-famiglia-session-v1';

const loginSection = document.getElementById('loginSection');
const appSection = document.getElementById('appSection');
const loginForm = document.getElementById('loginForm');
const usernameInput = document.getElementById('username');
const currentUserNode = document.getElementById('currentUser');
const logoutBtn = document.getElementById('logoutBtn');

const form = document.getElementById('expenseForm');
const descriptionInput = document.getElementById('description');
const amountInput = document.getElementById('amount');
const categoryInput = document.getElementById('category');
const categoryFilter = document.getElementById('categoryFilter');
const expenseList = document.getElementById('expenseList');
const otherExpenseList = document.getElementById('otherExpenseList');
const totalNode = document.getElementById('total');
const globalTotalsList = document.getElementById('globalTotalsList');
const installBtn = document.getElementById('installBtn');

const firebaseConfig = {
  apiKey: 'AIzaSyAJ-Jyjje5aKphgWxWYHHLeXBtzBwwLqNw',
  authDomain: 'gspesefamiglia.firebaseapp.com',
  projectId: 'gspesefamiglia',
  storageBucket: 'gspesefamiglia.firebasestorage.app',
  messagingSenderId: '713585908522',
  appId: '1:713585908522:web:pwa-gspesefamiglia'
};

let deferredPrompt;
let currentUser = loadSession();
let expensesByUser = loadExpensesByUser();
let db;

try {
  const app = initializeApp(firebaseConfig);
  db = getFirestore(app);
} catch (error) {
  console.error('Firebase init error:', error);
}

function loadSession() {
  try {
    const user = localStorage.getItem(SESSION_KEY);
    return user?.trim() || null;
  } catch {
    return null;
  }
}

function saveSession(user) {
  if (!user) {
    localStorage.removeItem(SESSION_KEY);
    return;
  }
  localStorage.setItem(SESSION_KEY, user);
}

function loadExpensesByUser() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? {};
  } catch {
    return {};
  }
}

function saveExpensesByUser() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(expensesByUser));
}

function uuid() {
  return crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function normalizeExpense(raw) {
  return {
    id: String(raw.id ?? uuid()),
    description: String(raw.description ?? ''),
    amount: Number(raw.amount ?? 0),
    category: String(raw.category ?? 'Altro'),
    createdAt: String(raw.createdAt ?? new Date().toISOString())
  };
}

function getUserExpenses() {
  if (!currentUser) {
    return [];
  }
  return expensesByUser[currentUser] ?? [];
}

function setUserExpenses(expenses) {
  if (!currentUser) {
    return;
  }
  expensesByUser[currentUser] = expenses.map(normalizeExpense);
  saveExpensesByUser();
}

function getOtherUsersExpenses() {
  if (!currentUser) {
    return [];
  }

  return Object.entries(expensesByUser)
    .filter(([username]) => username !== currentUser)
    .flatMap(([username, expenses]) =>
      expenses.map((expense) => ({ ...expense, owner: username }))
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function currency(value) {
  return new Intl.NumberFormat('it-IT', {
    style: 'currency',
    currency: 'EUR'
  }).format(value);
}

function renderAuth() {
  const loggedIn = Boolean(currentUser);
  loginSection.hidden = loggedIn;
  appSection.hidden = !loggedIn;

  if (loggedIn) {
    currentUserNode.textContent = currentUser;
  }
}

function renderGlobalTotals() {
  const totals = Object.entries(expensesByUser)
    .map(([username, expenses]) => {
      const total = expenses.reduce((sum, expense) => sum + expense.amount, 0);
      return { username, total };
    })
    .sort((a, b) => b.total - a.total || a.username.localeCompare(b.username, 'it'));

  if (totals.length === 0) {
    globalTotalsList.innerHTML = '<li>Nessun utente con spese registrate.</li>';
    return;
  }

  globalTotalsList.innerHTML = totals
    .map((item) => `<li><strong>${item.username}</strong><span>${currency(item.total)}</span></li>`)
    .join('');
}

function renderOwnExpenses() {
  if (!currentUser) {
    expenseList.innerHTML = '<li>Effettua il login per visualizzare le spese.</li>';
    totalNode.textContent = currency(0);
    return;
  }

  const userExpenses = getUserExpenses();
  const selectedCategory = categoryFilter.value;
  const filtered = selectedCategory === 'Tutte'
    ? userExpenses
    : userExpenses.filter((expense) => expense.category === selectedCategory);

  const total = filtered.reduce((sum, item) => sum + item.amount, 0);
  totalNode.textContent = currency(total);

  if (filtered.length === 0) {
    expenseList.innerHTML = '<li>Nessuna spesa registrata.</li>';
    return;
  }

  expenseList.innerHTML = filtered
    .map((item) => `
      <li>
        <span><strong>${item.description}</strong> · ${item.category}</span>
        <span>${currency(item.amount)}</span>
        <button data-id="${item.id}" aria-label="Elimina ${item.description}">✕</button>
      </li>
    `)
    .join('');
}

function renderOtherUsersExpenses() {
  if (!currentUser) {
    otherExpenseList.innerHTML = '<li>Effettua il login per visualizzare le spese degli altri utenti.</li>';
    return;
  }

  const otherExpenses = getOtherUsersExpenses();
  if (otherExpenses.length === 0) {
    otherExpenseList.innerHTML = '<li>Nessuna spesa disponibile da altri utenti.</li>';
    return;
  }

  otherExpenseList.innerHTML = otherExpenses
    .map((item) => `
      <li>
        <span><strong>${item.owner}</strong> · ${item.description} · ${item.category}</span>
        <span>${currency(item.amount)}</span>
      </li>
    `)
    .join('');
}

function renderAll() {
  renderAuth();
  renderGlobalTotals();
  renderOwnExpenses();
  renderOtherUsersExpenses();
}

async function syncFromFirebase() {
  if (!db) {
    return;
  }

  try {
    const snapshot = await getDocs(query(collection(db, 'spese'), orderBy('addedOn', 'desc')));
    const fromFirebase = {};

    snapshot.forEach((doc) => {
      const data = doc.data();
      const owner = String(data.addedBy ?? 'Sconosciuto');
      const createdAt = data.addedOn?.toDate ? data.addedOn.toDate().toISOString() : new Date().toISOString();
      const expense = normalizeExpense({
        id: data.id,
        description: data.nota,
        amount: data.euro,
        category: data.categoria,
        createdAt
      });
      fromFirebase[owner] = fromFirebase[owner] ?? [];
      fromFirebase[owner].push(expense);
    });

    expensesByUser = fromFirebase;
    saveExpensesByUser();
    renderAll();
  } catch (error) {
    console.error('Sync Firebase fallita, uso cache locale:', error);
  }
}

loginForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const username = usernameInput.value.trim();
  if (!username) {
    return;
  }

  currentUser = username;
  saveSession(currentUser);
  if (!expensesByUser[currentUser]) {
    expensesByUser[currentUser] = [];
    saveExpensesByUser();
  }

  loginForm.reset();
  categoryFilter.value = 'Tutte';
  renderAll();
});

logoutBtn.addEventListener('click', () => {
  currentUser = null;
  saveSession(null);
  renderAll();
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();

  if (!currentUser) {
    return;
  }

  const description = descriptionInput.value.trim();
  const amount = Number.parseFloat(amountInput.value);
  const category = categoryInput.value;

  if (!description || Number.isNaN(amount) || amount <= 0) {
    return;
  }

  const newExpense = normalizeExpense({
    id: uuid(),
    description,
    amount,
    category,
    createdAt: new Date().toISOString()
  });

  const userExpenses = getUserExpenses();
  userExpenses.unshift(newExpense);
  setUserExpenses(userExpenses);
  form.reset();
  renderAll();

  if (!db) {
    return;
  }

  try {
    await addDoc(collection(db, 'spese'), {
      id: newExpense.id,
      euro: newExpense.amount,
      nota: newExpense.description,
      categoria: newExpense.category,
      privata: false,
      addedBy: currentUser,
      addedOn: new Date(newExpense.createdAt)
    });
    await syncFromFirebase();
  } catch (error) {
    console.error('Salvataggio su Firebase fallito:', error);
  }
});

categoryFilter.addEventListener('change', renderOwnExpenses);

expenseList.addEventListener('click', async (event) => {
  const target = event.target;
  if (!(target instanceof HTMLButtonElement) || !currentUser) {
    return;
  }

  const id = target.dataset.id;
  const updated = getUserExpenses().filter((expense) => expense.id !== id);
  setUserExpenses(updated);
  renderAll();

  if (!db || !id) {
    return;
  }

  try {
    const snapshot = await getDocs(query(collection(db, 'spese'), where('id', '==', id)));
    await Promise.all(snapshot.docs.map((doc) => deleteDoc(doc.ref)));
    await syncFromFirebase();
  } catch (error) {
    console.error('Eliminazione su Firebase fallita:', error);
  }
});

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  deferredPrompt = event;
  installBtn.hidden = false;
});

installBtn.addEventListener('click', async () => {
  if (!deferredPrompt) {
    return;
  }
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  installBtn.hidden = true;
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./service-worker.js');
  });
}

renderAll();
syncFromFirebase();

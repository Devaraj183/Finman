// Constants
const API_BASE = 'http://localhost:8080/api';

// State
let state = {
    token: localStorage.getItem('token'),
    transactions: [],
    goals: []
};

// DOM Elements
const authSection = document.getElementById('auth-section');
const appSection = document.getElementById('app-section');
const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');
const navItems = document.querySelectorAll('.nav-item[data-target]');
const pageContents = document.querySelectorAll('.page-content');
const logoutBtn = document.getElementById('logout-btn');

// Charts
let statsChartInstance = null;
let expenseChartInstance = null;

// Initialization
function init() {
    if (state.token) {
        showApp();
    } else {
        showAuth();
    }
}

// Navigation
navItems.forEach(item => {
    item.addEventListener('click', (e) => {
        e.preventDefault();
        const target = item.getAttribute('data-target');
        
        navItems.forEach(n => n.classList.remove('active'));
        item.classList.add('active');
        
        pageContents.forEach(p => p.classList.remove('active'));
        document.getElementById(target).classList.add('active');
        
        if(target === 'dashboard') renderDashboard();
    });
});

// Auth Flow
document.getElementById('show-register').addEventListener('click', (e) => {
    e.preventDefault();
    loginForm.classList.remove('active');
    registerForm.classList.add('active');
});

document.getElementById('show-login').addEventListener('click', (e) => {
    e.preventDefault();
    registerForm.classList.remove('active');
    loginForm.classList.add('active');
});

loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;
    
    try {
        const res = await fetch(`${API_BASE}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        if (!res.ok) throw new Error('Login failed');
        const data = await res.json();
        
        state.token = data.access_token;
        localStorage.setItem('token', data.access_token);
        showApp();
    } catch (err) {
        document.getElementById('login-error').textContent = err.message;
    }
});

registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('register-email').value;
    const password = document.getElementById('register-password').value;
    
    try {
        const res = await fetch(`${API_BASE}/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        if (!res.ok) throw new Error('Registration failed');
        
        // Auto login
        const loginRes = await fetch(`${API_BASE}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        const data = await loginRes.json();
        
        state.token = data.access_token;
        localStorage.setItem('token', data.access_token);
        showApp();
    } catch (err) {
        document.getElementById('register-error').textContent = err.message;
    }
});

logoutBtn.addEventListener('click', (e) => {
    e.preventDefault();
    state.token = null;
    localStorage.removeItem('token');
    showAuth();
});

function showAuth() {
    authSection.style.display = 'flex';
    appSection.style.display = 'none';
}

function showApp() {
    authSection.style.display = 'none';
    appSection.style.display = 'flex';
    fetchData();
}

// Data Fetching
async function fetchData() {
    try {
        const [txRes, goalsRes] = await Promise.all([
            fetch(`${API_BASE}/transactions/`, { headers: { 'Authorization': `Bearer ${state.token}` } }),
            fetch(`${API_BASE}/goals/`, { headers: { 'Authorization': `Bearer ${state.token}` } })
        ]);
        
        if (!txRes.ok || !goalsRes.ok) throw new Error('Failed to fetch data');
        
        state.transactions = await txRes.json();
        state.goals = await goalsRes.json();
        
        renderDashboard();
        renderTransactions();
        renderGoals();
    } catch (err) {
        console.error(err);
        if(err.message.includes('401') || err.message.includes('403')) {
            logoutBtn.click();
        }
    }
}

// Utility formatting
const formatMoney = (amount) => `₹${Number(amount).toLocaleString('en-IN')}`;

// Dashboard
function renderDashboard() {
    let income = 0;
    let expense = 0;
    
    const monthlyData = {};
    const categoryData = {};
    
    state.transactions.forEach(tx => {
        const amt = parseFloat(tx.amount);
        if (tx.type === 'income') income += amt;
        if (tx.type === 'expense') {
            expense += amt;
            categoryData[tx.category] = (categoryData[tx.category] || 0) + amt;
        }
        
        // Mocking monthly data by grouping by month-year
        const date = new Date(tx.date || Date.now());
        const monthKey = `${date.toLocaleString('default', { month: 'short' })}`;
        
        if(!monthlyData[monthKey]) monthlyData[monthKey] = { income: 0, expense: 0 };
        if(tx.type === 'income') monthlyData[monthKey].income += amt;
        if(tx.type === 'expense') monthlyData[monthKey].expense += amt;
    });
    
    const balance = income - expense;
    
    document.getElementById('dash-balance').textContent = formatMoney(balance);
    document.getElementById('dash-income').textContent = formatMoney(income);
    document.getElementById('dash-expense').textContent = formatMoney(expense);
    
    renderCharts(monthlyData, categoryData);
}

function renderCharts(monthlyData, categoryData) {
    // Line Chart
    const statsCtx = document.getElementById('statsChart').getContext('2d');
    if (statsChartInstance) statsChartInstance.destroy();
    
    const labels = Object.keys(monthlyData).length ? Object.keys(monthlyData) : ['Jan', 'Feb', 'Mar'];
    const incData = labels.map(l => monthlyData[l]?.income || 0);
    const expData = labels.map(l => monthlyData[l]?.expense || 0);
    
    statsChartInstance = new Chart(statsCtx, {
        type: 'line',
        data: {
            labels,
            datasets: [
                { label: 'Income', data: incData, borderColor: '#10b981', tension: 0.4 },
                { label: 'Expenses', data: expData, borderColor: '#ef4444', tension: 0.4 }
            ]
        },
        options: { responsive: true }
    });
    
    // Doughnut Chart
    const expCtx = document.getElementById('expenseChart').getContext('2d');
    if (expenseChartInstance) expenseChartInstance.destroy();
    
    const catLabels = Object.keys(categoryData);
    const catVals = Object.values(categoryData);
    
    expenseChartInstance = new Chart(expCtx, {
        type: 'doughnut',
        data: {
            labels: catLabels,
            datasets: [{
                data: catVals,
                backgroundColor: ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6']
            }]
        },
        options: { responsive: true, cutout: '70%' }
    });
}

// Transactions
document.getElementById('add-transaction-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const tx = {
        type: document.getElementById('tx-type').value,
        amount: parseFloat(document.getElementById('tx-amount').value),
        category: document.getElementById('tx-category').value,
        description: document.getElementById('tx-desc').value
    };
    
    try {
        const res = await fetch(`${API_BASE}/transactions/`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${state.token}`
            },
            body: JSON.stringify(tx)
        });
        if(res.ok) {
            e.target.reset();
            fetchData();
        }
    } catch(err) {
        console.error(err);
    }
});

function renderTransactions() {
    const tbody = document.getElementById('transactions-body');
    tbody.innerHTML = '';
    
    // sort by date descending (mock if missing)
    const sorted = [...state.transactions].reverse();
    
    sorted.forEach(tx => {
        const tr = document.createElement('tr');
        const dateStr = tx.date ? new Date(tx.date).toLocaleDateString() : new Date().toLocaleDateString();
        
        tr.innerHTML = `
            <td>${dateStr}</td>
            <td>${tx.description}</td>
            <td>${tx.category}</td>
            <td><span class="badge ${tx.type}">${formatMoney(tx.amount)}</span></td>
            <td><button class="del-btn" onclick="deleteTransaction('${tx.id}')"><i data-lucide="trash-2"></i></button></td>
        `;
        tbody.appendChild(tr);
    });
    lucide.createIcons();
}

window.deleteTransaction = async (id) => {
    if(!confirm('Delete transaction?')) return;
    try {
        await fetch(`${API_BASE}/transactions/${id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${state.token}` }
        });
        fetchData();
    } catch(err) { console.error(err); }
};

// Goals
document.getElementById('add-goal-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const goal = {
        name: document.getElementById('goal-name').value,
        targetAmount: parseFloat(document.getElementById('goal-target').value),
        currentAmount: parseFloat(document.getElementById('goal-current').value || 0),
        category: document.getElementById('goal-category').value
    };
    
    try {
        const res = await fetch(`${API_BASE}/goals/`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${state.token}`
            },
            body: JSON.stringify(goal)
        });
        if(res.ok) {
            e.target.reset();
            fetchData();
        }
    } catch(err) { console.error(err); }
});

function renderGoals() {
    const container = document.getElementById('goals-container');
    container.innerHTML = '';
    
    let totalSaved = 0;
    
    state.goals.forEach(goal => {
        // Find savings for this goal in transactions
        const savingsForGoal = state.transactions
            .filter(tx => tx.type === 'savings' && tx.category.toLowerCase() === goal.name.toLowerCase())
            .reduce((sum, tx) => sum + parseFloat(tx.amount), 0);
            
        const currentAmount = parseFloat(goal.currentAmount || 0) + savingsForGoal;
        const targetAmount = parseFloat(goal.targetAmount);
        
        totalSaved += currentAmount;
        
        let percentage = Math.min(100, Math.round((currentAmount / targetAmount) * 100));
        if (isNaN(percentage)) percentage = 0;
        
        const deg = (percentage / 100) * 360;
        
        const card = document.createElement('div');
        card.className = 'card goal-card';
        card.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: flex-start;">
                <div>
                    <h3 style="margin-bottom: 5px;">${goal.name}</h3>
                    <p style="color: var(--light-text-muted); font-size: 14px;">${goal.category}</p>
                </div>
                <button class="del-btn" onclick="deleteGoal('${goal.id}')"><i data-lucide="trash-2"></i></button>
            </div>
            
            <div style="display: flex; gap: 20px; align-items: center;">
                <div class="goal-progress" style="background: conic-gradient(var(--color-primary) ${deg}deg, #e5e7eb ${deg}deg);">
                    <div class="goal-progress-inner">${percentage}%</div>
                </div>
                <div>
                    <p style="font-size: 14px; color: var(--light-text-muted);">Target</p>
                    <p style="font-weight: 600;">${formatMoney(targetAmount)}</p>
                    <p style="font-size: 14px; color: var(--light-text-muted); margin-top: 5px;">Current</p>
                    <p style="font-weight: 600; color: var(--color-primary);">${formatMoney(currentAmount)}</p>
                </div>
            </div>
        `;
        container.appendChild(card);
    });
    
    document.getElementById('total-saved-goals').textContent = formatMoney(totalSaved);
    lucide.createIcons();
}

window.deleteGoal = async (id) => {
    if(!confirm('Delete goal?')) return;
    try {
        await fetch(`${API_BASE}/goals/${id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${state.token}` }
        });
        fetchData();
    } catch(err) { console.error(err); }
};

// AI Chat
const chatForm = document.getElementById('chat-form');
const chatInput = document.getElementById('chat-input');
const chatWindow = document.getElementById('chat-window');

chatForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = chatInput.value.trim();
    if(!msg) return;
    
    appendMessage(msg, 'user');
    chatInput.value = '';
    
    try {
        // Mocking AI endpoint for now, or use real one if provided
        const res = await fetch(`${API_BASE}/ai/chat`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${state.token}`
            },
            body: JSON.stringify({ message: msg })
        });
        if(res.ok) {
            const data = await res.json();
            appendMessage(data.reply || data.response || "I am analyzing that...", 'bot');
        } else {
            appendMessage("Sorry, the AI service is currently unavailable.", 'bot');
        }
    } catch(err) {
        appendMessage("Network error communicating with AI.", 'bot');
    }
});

function appendMessage(text, sender) {
    const div = document.createElement('div');
    div.className = `chat-message ${sender}`;
    div.textContent = text;
    chatWindow.appendChild(div);
    chatWindow.scrollTop = chatWindow.scrollHeight;
}

// Run
init();

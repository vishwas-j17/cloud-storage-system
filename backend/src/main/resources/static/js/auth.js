// ============================================
// CloudVault — Auth Module (auth.js)
// Handles login, registration, tab switching
// ============================================

const API_BASE = window.location.origin;

// On load, check if already authenticated
document.addEventListener('DOMContentLoaded', () => {
    const token = localStorage.getItem('cv_token');
    if (token) {
        window.location.href = '/dashboard.html';
        return;
    }
    initAuthPage();
});

function initAuthPage() {
    // Tab switching
    const loginTab = document.getElementById('loginTab');
    const registerTab = document.getElementById('registerTab');
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    const tabIndicator = document.getElementById('tabIndicator');

    loginTab.addEventListener('click', () => {
        loginTab.classList.add('active');
        registerTab.classList.remove('active');
        loginForm.classList.add('active');
        registerForm.classList.remove('active');
        tabIndicator.classList.remove('right');
        hideMessage();
    });

    registerTab.addEventListener('click', () => {
        registerTab.classList.add('active');
        loginTab.classList.remove('active');
        registerForm.classList.add('active');
        loginForm.classList.remove('active');
        tabIndicator.classList.add('right');
        hideMessage();
    });

    // Login form
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('loginBtn');
        setLoading(btn, true);

        const username = document.getElementById('loginUsername').value.trim();
        const password = document.getElementById('loginPassword').value;

        try {
            const res = await fetch(`${API_BASE}/api/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            });

            const data = await res.json();

            if (res.ok) {
                localStorage.setItem('cv_token', data.token);
                localStorage.setItem('cv_username', data.username);
                showMessage('Login successful! Redirecting...', 'success');
                setTimeout(() => {
                    window.location.href = '/dashboard.html';
                }, 500);
            } else {
                showMessage(data.error || 'Login failed', 'error');
            }
        } catch (err) {
            showMessage('Connection error. Is the server running?', 'error');
        } finally {
            setLoading(btn, false);
        }
    });

    // Register form
    registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('registerBtn');
        setLoading(btn, true);

        const username = document.getElementById('regUsername').value.trim();
        const email = document.getElementById('regEmail').value.trim();
        const password = document.getElementById('regPassword').value;

        try {
            const res = await fetch(`${API_BASE}/api/auth/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, email, password })
            });

            const data = await res.json();

            if (res.ok) {
                localStorage.setItem('cv_token', data.token);
                localStorage.setItem('cv_username', data.username);
                showMessage('Account created! Redirecting...', 'success');
                setTimeout(() => {
                    window.location.href = '/dashboard.html';
                }, 500);
            } else {
                showMessage(data.error || 'Registration failed', 'error');
            }
        } catch (err) {
            showMessage('Connection error. Is the server running?', 'error');
        } finally {
            setLoading(btn, false);
        }
    });
}

function setLoading(btn, loading) {
    const text = btn.querySelector('.btn-text');
    const loader = btn.querySelector('.btn-loader');
    if (loading) {
        text.style.display = 'none';
        loader.style.display = 'block';
        btn.disabled = true;
    } else {
        text.style.display = 'inline';
        loader.style.display = 'none';
        btn.disabled = false;
    }
}

function showMessage(msg, type) {
    const el = document.getElementById('authMessage');
    el.textContent = msg;
    el.className = 'auth-message ' + type;
    el.style.display = 'block';
}

function hideMessage() {
    const el = document.getElementById('authMessage');
    el.style.display = 'none';
}

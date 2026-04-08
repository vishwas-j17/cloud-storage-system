// ============================================
// CloudVault — Dashboard Module (app.js)
// File management: upload, list, download, delete
// ============================================

const API_BASE = window.location.origin;
let currentFiles = [];
let deleteTargetId = null;

// ---- Init ----
document.addEventListener('DOMContentLoaded', () => {
    const token = localStorage.getItem('cv_token');
    if (!token) {
        window.location.href = '/index.html';
        return;
    }
    initDashboard();
});

function initDashboard() {
    // Set user info
    const username = localStorage.getItem('cv_username') || 'User';
    document.getElementById('userName').textContent = username;
    document.getElementById('userAvatar').textContent = username.charAt(0).toUpperCase();

    // Load data
    loadFiles();
    loadStorageUsage();

    // Event listeners
    setupUpload();
    setupSearch();
    setupLogout();
    setupDeleteModal();
}

// ---- Auth Header ----
function authHeaders() {
    return {
        'Authorization': 'Bearer ' + localStorage.getItem('cv_token')
    };
}

function authJsonHeaders() {
    return {
        'Authorization': 'Bearer ' + localStorage.getItem('cv_token'),
        'Content-Type': 'application/json'
    };
}

// ---- Load Files ----
async function loadFiles() {
    try {
        const res = await fetch(`${API_BASE}/api/files`, {
            headers: authHeaders()
        });

        if (res.status === 401 || res.status === 403) {
            logout();
            return;
        }

        currentFiles = await res.json();
        renderFiles(currentFiles);
    } catch (err) {
        showToast('Failed to load files', 'error');
    }
}

// ---- Storage Usage ----
async function loadStorageUsage() {
    try {
        const res = await fetch(`${API_BASE}/api/files/usage`, {
            headers: authHeaders()
        });

        if (!res.ok) return;

        const data = await res.json();
        document.getElementById('storageUsed').textContent = data.formattedSize || '0 B';
        document.getElementById('totalFiles').textContent = data.fileCount || 0;
    } catch (err) {
        // Silently fail
    }
}

// ---- Render Files ----
function renderFiles(files) {
    const list = document.getElementById('filesList');
    const countEl = document.getElementById('filesCount');
    const emptyState = document.getElementById('emptyState');

    countEl.textContent = files.length + ' file' + (files.length !== 1 ? 's' : '');

    if (files.length === 0) {
        list.innerHTML = '';
        list.appendChild(createEmptyState());
        return;
    }

    list.innerHTML = '';
    files.forEach((file, idx) => {
        const item = createFileItem(file, idx);
        list.appendChild(item);
    });
}

function createEmptyState() {
    const div = document.createElement('div');
    div.className = 'empty-state';
    div.id = 'emptyState';
    div.innerHTML = `
        <div class="empty-icon">
            <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1">
                <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
            </svg>
        </div>
        <h3>No files yet</h3>
        <p>Upload your first file to get started</p>
    `;
    return div;
}

function createFileItem(file, idx) {
    const div = document.createElement('div');
    div.className = 'file-item';
    div.style.animationDelay = (idx * 0.05) + 's';

    const ext = getFileExtension(file.filename);
    const iconClass = getFileIconClass(ext);
    const dateStr = formatDate(file.uploadDate);

    div.innerHTML = `
        <div class="file-info">
            <div class="file-icon ${iconClass}">
                ${ext || '?'}
            </div>
            <div class="file-details">
                <div class="file-name" title="${escapeHtml(file.filename)}">${escapeHtml(file.filename)}</div>
                <div class="file-meta">
                    <span>${file.formattedSize || formatSize(file.size)}</span>
                    <span>${dateStr}</span>
                </div>
            </div>
        </div>
        <div class="file-actions">
            <button class="file-action-btn download" title="Download" onclick="downloadFile(${file.id}, '${escapeHtml(file.filename)}')">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                    <polyline points="7 10 12 15 17 10"/>
                    <line x1="12" y1="15" x2="12" y2="3"/>
                </svg>
            </button>
            <button class="file-action-btn delete" title="Delete" onclick="confirmDelete(${file.id})">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <polyline points="3 6 5 6 21 6"/>
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                </svg>
            </button>
        </div>
    `;
    return div;
}

// ---- Upload ----
function setupUpload() {
    const dropzone = document.getElementById('dropzone');
    const fileInput = document.getElementById('fileInput');
    const quickUploadBtn = document.getElementById('quickUploadBtn');

    // Click to upload
    dropzone.addEventListener('click', () => fileInput.click());
    quickUploadBtn.addEventListener('click', () => fileInput.click());

    // File selected
    fileInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            uploadFiles(e.target.files);
            fileInput.value = '';
        }
    });

    // Drag & drop
    dropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropzone.classList.add('dragover');
    });

    dropzone.addEventListener('dragleave', () => {
        dropzone.classList.remove('dragover');
    });

    dropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropzone.classList.remove('dragover');
        if (e.dataTransfer.files.length > 0) {
            uploadFiles(e.dataTransfer.files);
        }
    });
}

async function uploadFiles(fileList) {
    for (const file of fileList) {
        await uploadSingleFile(file);
    }
}

async function uploadSingleFile(file) {
    const container = document.getElementById('uploadProgressContainer');
    const filenameEl = document.getElementById('progressFilename');
    const fillEl = document.getElementById('progressFill');
    const percentEl = document.getElementById('progressPercent');

    filenameEl.textContent = file.name;
    fillEl.style.width = '0%';
    percentEl.textContent = '0%';
    container.style.display = 'block';

    const formData = new FormData();
    formData.append('file', file);

    try {
        const xhr = new XMLHttpRequest();

        const uploadPromise = new Promise((resolve, reject) => {
            xhr.upload.addEventListener('progress', (e) => {
                if (e.lengthComputable) {
                    const pct = Math.round((e.loaded / e.total) * 100);
                    fillEl.style.width = pct + '%';
                    percentEl.textContent = pct + '%';
                }
            });

            xhr.addEventListener('load', () => {
                if (xhr.status >= 200 && xhr.status < 300) {
                    resolve(JSON.parse(xhr.responseText));
                } else {
                    try {
                        const err = JSON.parse(xhr.responseText);
                        reject(new Error(err.error || 'Upload failed'));
                    } catch {
                        reject(new Error('Upload failed'));
                    }
                }
            });

            xhr.addEventListener('error', () => reject(new Error('Network error')));
        });

        xhr.open('POST', `${API_BASE}/api/files/upload`);
        xhr.setRequestHeader('Authorization', 'Bearer ' + localStorage.getItem('cv_token'));
        xhr.send(formData);

        await uploadPromise;

        showToast('Uploaded: ' + file.name, 'success');
        loadFiles();
        loadStorageUsage();
    } catch (err) {
        showToast(err.message || 'Upload failed', 'error');
    } finally {
        setTimeout(() => {
            container.style.display = 'none';
        }, 1500);
    }
}

// ---- Download ----
async function downloadFile(fileId, filename) {
    try {
        const res = await fetch(`${API_BASE}/api/files/${fileId}`, {
            headers: authHeaders()
        });

        if (!res.ok) {
            showToast('Download failed', 'error');
            return;
        }

        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);

        showToast('Downloaded: ' + filename, 'success');
    } catch (err) {
        showToast('Download failed', 'error');
    }
}

// ---- Delete ----
function setupDeleteModal() {
    document.getElementById('cancelDeleteBtn').addEventListener('click', closeDeleteModal);
    document.getElementById('confirmDeleteBtn').addEventListener('click', executeDelete);

    // Close on overlay click
    document.getElementById('deleteModal').addEventListener('click', (e) => {
        if (e.target.id === 'deleteModal') closeDeleteModal();
    });
}

function confirmDelete(fileId) {
    deleteTargetId = fileId;
    document.getElementById('deleteModal').style.display = 'flex';
}

function closeDeleteModal() {
    document.getElementById('deleteModal').style.display = 'none';
    deleteTargetId = null;
}

async function executeDelete() {
    if (!deleteTargetId) return;

    const fileId = deleteTargetId;
    closeDeleteModal();

    try {
        const res = await fetch(`${API_BASE}/api/files/${fileId}`, {
            method: 'DELETE',
            headers: authHeaders()
        });

        if (res.ok) {
            showToast('File deleted', 'success');
            loadFiles();
            loadStorageUsage();
        } else {
            const data = await res.json();
            showToast(data.error || 'Delete failed', 'error');
        }
    } catch (err) {
        showToast('Delete failed', 'error');
    }
}

// ---- Search ----
function setupSearch() {
    const searchInput = document.getElementById('searchInput');
    let debounceTimer;

    searchInput.addEventListener('input', () => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
            const query = searchInput.value.toLowerCase().trim();
            if (!query) {
                renderFiles(currentFiles);
            } else {
                const filtered = currentFiles.filter(f =>
                    f.filename.toLowerCase().includes(query)
                );
                renderFiles(filtered);
            }
        }, 200);
    });
}

// ---- Logout ----
function setupLogout() {
    document.getElementById('logoutBtn').addEventListener('click', logout);
}

function logout() {
    localStorage.removeItem('cv_token');
    localStorage.removeItem('cv_username');
    window.location.href = '/index.html';
}

// ---- Toast Notifications ----
function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = 'toast ' + type;

    const icons = {
        success: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>',
        error: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>',
        info: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>'
    };

    toast.innerHTML = (icons[type] || icons.info) + ' <span>' + escapeHtml(message) + '</span>';
    container.appendChild(toast);

    setTimeout(() => {
        toast.style.transition = 'opacity 0.3s, transform 0.3s';
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(40px)';
        setTimeout(() => toast.remove(), 300);
    }, 3500);
}

// ---- Utility Functions ----
function getFileExtension(filename) {
    const parts = filename.split('.');
    return parts.length > 1 ? parts.pop().toLowerCase() : '';
}

function getFileIconClass(ext) {
    const imageExts = ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'svg', 'webp', 'ico'];
    const videoExts = ['mp4', 'avi', 'mkv', 'mov', 'wmv', 'flv', 'webm'];
    const docExts = ['pdf', 'doc', 'docx', 'txt', 'rtf', 'odt', 'xls', 'xlsx', 'ppt', 'pptx', 'csv'];
    const archiveExts = ['zip', 'rar', '7z', 'tar', 'gz', 'bz2'];
    const codeExts = ['js', 'ts', 'py', 'java', 'html', 'css', 'json', 'xml', 'c', 'cpp', 'go', 'rs', 'rb', 'php', 'sh'];

    if (imageExts.includes(ext)) return 'img';
    if (videoExts.includes(ext)) return 'vid';
    if (docExts.includes(ext)) return 'doc';
    if (archiveExts.includes(ext)) return 'archive';
    if (codeExts.includes(ext)) return 'code';
    return 'default';
}

function formatDate(dateStr) {
    if (!dateStr) return '';
    try {
        const date = new Date(dateStr);
        const now = new Date();
        const diff = now - date;
        const mins = Math.floor(diff / 60000);
        const hours = Math.floor(diff / 3600000);
        const days = Math.floor(diff / 86400000);

        if (mins < 1) return 'Just now';
        if (mins < 60) return mins + 'm ago';
        if (hours < 24) return hours + 'h ago';
        if (days < 7) return days + 'd ago';

        return date.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined
        });
    } catch {
        return '';
    }
}

function formatSize(bytes) {
    if (!bytes) return '0 B';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    return (bytes / (1024 * 1024 * 1024)).toFixed(1) + ' GB';
}

function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

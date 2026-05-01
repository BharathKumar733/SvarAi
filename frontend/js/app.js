// Global State
const state = {
    sessionId: null,
    isRecording: false,
    audioBlob: null,
    backendUrl: 'http://localhost:8000',
    currentStep: 1,
    cloningProgress: 0,
    selectedEmotion: 'neutral',
    currentAudio: null,
    // Auth & Voice State
    user: null,
    token: localStorage.getItem('auth_token'),
    savedVoices: [],
    selectedVoiceId: null
};

// DOM Elements
const elements = {
    backendStatus: document.getElementById('backend-status'),

    // Auth Elements
    authGuest: document.getElementById('auth-guest'),
    authUser: document.getElementById('auth-user'),
    userDisplayName: document.getElementById('user-display-name'),
    btnLogout: document.getElementById('btn-logout'),
    userMenuBtn: document.getElementById('user-menu-btn'),
    userDropdown: document.getElementById('user-dropdown'),

    // Modals
    modalOverlay: document.getElementById('modal-overlay'),
    modalLogin: document.getElementById('modal-login'),
    modalSignup: document.getElementById('modal-signup'),
    modalSaveVoice: document.getElementById('modal-save-voice'),
    formLogin: document.getElementById('form-login'),
    formSignup: document.getElementById('form-signup'),
    formSaveVoice: document.getElementById('form-save-voice'),

    // Voice Panel (Dropdown)
    voicesList: document.getElementById('voices-list'),
    voiceCountBadge: document.getElementById('voice-count-badge'),

    // Step 1
    btnRecord: document.getElementById('btn-record'),
    btnStop: document.getElementById('btn-stop'),
    btnPlayRecord: document.getElementById('btn-play-record'),
    btnStopPlay: document.getElementById('btn-stop-play'),
    timer: document.getElementById('recording-timer'),
    micLevel: document.getElementById('mic-level'),
    qualityText: document.getElementById('quality-text'),
    dropZone: document.getElementById('drop-zone'),
    fileInput: document.getElementById('file-input'),
    btnUploadServer: document.getElementById('btn-upload-server'),

    // Step 2 & 3
    card2: document.getElementById('step-2'),
    card3: document.getElementById('step-3'),
    btnClone: document.getElementById('btn-clone'),
    cloneProgress: document.getElementById('clone-progress'),
    clonePercent: document.getElementById('clone-percent'),
    ttsInput: document.getElementById('tts-input'),
    charCount: document.getElementById('char-current'),
    btnGenerate: document.getElementById('btn-generate'),
    resultArea: document.getElementById('result-area'),
    btnPlayResult: document.getElementById('btn-play-result'),
    btnDownload: document.getElementById('btn-download'),
    resultTime: document.getElementById('result-time')
};

// Init WaveSurfer for Recording
let wavesurferRecord;
let microphone;
let mediaRecorder;
let recordedChunks = [];
let recordInterval;

// Init WaveSurfer for Result
let wavesurferResult;

document.addEventListener('DOMContentLoaded', () => {
    initApp();
});

async function initApp() {
    initWaveSurfers();
    setupEventListeners();
    setupAuthListeners();
    checkBackend();
    checkAuthStatus(); // Check if user already logged in


}

function initWaveSurfers() {
    // Recorder WaveSurfer
    wavesurferRecord = WaveSurfer.create({
        container: '#waveform-recorder',
        waveColor: '#6366f1',
        progressColor: '#818cf8',
        cursorColor: '#ffffff',
        barWidth: 3,
        barRadius: 3,
        cursorWidth: 1,
        height: 60,
        barGap: 3,
        plugins: [
            WaveSurfer.microphone.create()
        ]
    });

    microphone = wavesurferRecord.microphone;

    microphone.on('deviceReady', function (stream) {
        console.log('Device ready!', stream);
    });

    microphone.on('deviceError', function (code) {
        console.warn('Device error: ' + code);
        showToast('Microphone access denied', 'error');
    });

    // Result WaveSurfer
    wavesurferResult = WaveSurfer.create({
        container: '#waveform-result',
        waveColor: '#10b981',
        progressColor: '#34d399',
        cursorColor: '#ffffff',
        barWidth: 2,
        barRadius: 2,
        cursorWidth: 1,
        height: 30,
        barGap: 2
    });
}

function setupEventListeners() {
    // Tabs
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));

            e.target.classList.add('active');
            document.getElementById(`tab-${e.target.dataset.tab}`).classList.add('active');
        });
    });

    // Recording Controls
    elements.btnRecord.addEventListener('click', startRecording);
    elements.btnStop.addEventListener('click', stopRecording);

    // Playback Controls
    elements.btnPlayRecord.addEventListener('click', () => {
        if (state.audioBlob) {
            // Stop existing if any
            if (state.currentAudio) {
                state.currentAudio.pause();
                state.currentAudio = null;
            }

            const audioUrl = URL.createObjectURL(state.audioBlob);
            state.currentAudio = new Audio(audioUrl);

            state.currentAudio.onended = () => {
                elements.btnStopPlay.disabled = true;
                state.currentAudio = null;
            };

            state.currentAudio.play();
            elements.btnStopPlay.disabled = false;
        }
    });

    elements.btnStopPlay.addEventListener('click', () => {
        if (state.currentAudio) {
            state.currentAudio.pause();
            state.currentAudio.currentTime = 0; // optional reset
            state.currentAudio = null;
        }
        elements.btnStopPlay.disabled = true;
    });

    // Upload
    elements.dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        elements.dropZone.classList.add('dragover');
    });
    elements.dropZone.addEventListener('dragleave', () => elements.dropZone.classList.remove('dragover'));
    elements.dropZone.addEventListener('drop', handleDrop);
    elements.fileInput.addEventListener('change', handleFileSelect);
    document.getElementById('btn-clear-file').addEventListener('click', clearFile);
    elements.btnUploadServer.addEventListener('click', uploadToServer);

    // Cloning
    elements.btnClone.addEventListener('click', startCloning);

    // TTS
    // TTS Input Limit Logic
    elements.ttsInput.addEventListener('input', (e) => {
        const text = e.target.value || '';
        const currentLength = text.length;

        const nonAsciiCount = (text.match(/[^\x00-\x7F]/g) || []).length;
        const ratio = currentLength === 0 ? 0 : (nonAsciiCount / currentLength);

        const isLikelyEnglish = nonAsciiCount === 0 || ratio < 0.1;

        const limit = isLikelyEnglish ? Infinity : 250;
        const limitDisplay = isLikelyEnglish ? '∞' : 250;

        // Update UI
        document.getElementById('char-current').innerText = currentLength;
        document.getElementById('char-limit').innerText = limitDisplay;

        if (currentLength > limit) {
            document.querySelector('.char-count').style.color = 'var(--danger)';
            elements.btnGenerate.disabled = true;
        } else {
            document.querySelector('.char-count').style.color = 'var(--text-secondary)';
            if (!state.isRecording && (state.sessionId || state.isCloned)) {
                elements.btnGenerate.disabled = false;
            }
        }
    });


    document.querySelectorAll('.emotion-pill').forEach(pill => {
        pill.addEventListener('click', (e) => {
            document.querySelectorAll('.emotion-pill').forEach(p => p.classList.remove('active'));
            const target = e.currentTarget;
            target.classList.add('active');
            state.selectedEmotion = target.dataset.emotion;
        });
    });

    elements.btnGenerate.addEventListener('click', generateSpeech);

    // Result Player
    elements.btnPlayResult.addEventListener('click', () => {
        wavesurferResult.playPause();
        const icon = elements.btnPlayResult.querySelector('i');
        icon.classList.toggle('fa-play');
        icon.classList.toggle('fa-pause');
    });

    wavesurferResult.on('finish', () => {
        elements.btnPlayResult.querySelector('i').classList.remove('fa-pause');
        elements.btnPlayResult.querySelector('i').classList.add('fa-play');
    });
}

// Backend Check
async function checkBackend() {
    try {
        const res = await axios.get(`${state.backendUrl}/`);
        if (res.status === 200) {
            elements.backendStatus.classList.remove('error');
            elements.backendStatus.innerHTML = '<span class="status-dot"></span><span class="status-text">Connected</span>';
        }
    } catch (err) {
        console.error('Backend offline', err);
        showToast('Cannot connect to backend server', 'error');
    }
}

// Utility: Timer
function startTimer() {
    let seconds = 0;
    elements.timer.innerText = "00:00 / 02:00";
    recordInterval = setInterval(() => {
        seconds++;
        const mins = Math.floor(seconds / 60).toString().padStart(2, '0');
        const secs = (seconds % 60).toString().padStart(2, '0');
        elements.timer.innerText = `${mins}:${secs} / 02:00`;

        // Auto stop at 2 mins
        if (seconds >= 120) stopRecording();
    }, 1000);
}

// Recording Logic
async function startRecording() {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({
            audio: {
                noiseSuppression: true,
                echoCancellation: true,
                autoGainControl: true
            }
        });
        mediaRecorder = new MediaRecorder(stream);
        recordedChunks = [];

        mediaRecorder.ondataavailable = (event) => {
            if (event.data.size > 0) recordedChunks.push(event.data);
        };

        mediaRecorder.onstop = () => {
            state.audioBlob = new Blob(recordedChunks, { type: 'audio/wav' });
            elements.btnPlayRecord.disabled = false;
            elements.btnUploadServer.disabled = false;

            // Analyze a bit? (Fake quality check)
            elements.qualityText.innerText = "Good Quality";
            elements.qualityText.style.color = "var(--secondary)";
        };

        mediaRecorder.start();
        wavesurferRecord.microphone.start();

        state.isRecording = true;
        elements.btnRecord.disabled = true;
        elements.btnRecord.classList.add('pulsing');
        elements.btnStop.disabled = false;

        startTimer();

    } catch (err) {
        showToast('Error accessing microphone', 'error');
        console.error(err);
    }
}

function stopRecording() {
    if (!state.isRecording) return;

    mediaRecorder.stop();
    wavesurferRecord.microphone.stop();
    clearInterval(recordInterval);

    state.isRecording = false;
    elements.btnRecord.disabled = false;
    elements.btnRecord.classList.remove('pulsing');
    elements.btnStop.disabled = true;
}


// File Handling
function handleDrop(e) {
    e.preventDefault();
    elements.dropZone.classList.remove('dragover');
    if (e.dataTransfer.files.length) {
        processFile(e.dataTransfer.files[0]);
    }
}

function handleFileSelect(e) {
    if (e.target.files.length) {
        processFile(e.target.files[0]);
    }
}

function processFile(file) {
    // Validation
    const validTypes = ['audio/wav', 'audio/mpeg', 'audio/ogg', 'audio/flac'];
    if (!validTypes.includes(file.type)) {
        showToast('Invalid file format. Please upload WAV, MP3, OGG or FLAC.', 'error');
        return;
    }

    // Max size check loosely (approx 10MB for 150s wav)
    if (file.size > 20 * 1024 * 1024) {
        showToast('File too large.', 'error');
        return;
    }

    state.audioBlob = file;
    document.getElementById('filename').innerText = file.name;
    document.getElementById('file-info').classList.remove('hidden');
    elements.dropZone.classList.add('hidden');
    elements.btnUploadServer.disabled = false;
}

function clearFile() {
    state.audioBlob = null;
    document.getElementById('file-input').value = '';
    document.getElementById('file-info').classList.add('hidden');
    elements.dropZone.classList.remove('hidden');
    elements.btnUploadServer.disabled = true;
}

// API Integration
async function uploadToServer() {
    if (!state.audioBlob) return;

    // A. Check if user is logged in and can save
    if (state.user && state.savedVoices.length < 2) {
        window.openModal('modal-save-voice');
        return;
    }

    // Else: Upload as temporary session
    await performUpload();
}

async function performUpload() {
    if (!state.audioBlob) return;

    const formData = new FormData();
    formData.append('file', state.audioBlob, 'recording.wav');

    // Button loading state
    const originalText = elements.btnUploadServer.innerHTML;
    elements.btnUploadServer.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Uploading...';
    elements.btnUploadServer.disabled = true;

    try {
        const config = {};

        // ✅ CRITICAL FIX: remove auth header for guest uploads
        if (!state.user) {
            config.headers = {
                Authorization: undefined
            };
        }

        const res = await axios.post(`${state.backendUrl}/api/upload`, formData, config);

        if (res.data.session_id) {
            state.sessionId = res.data.session_id;
            showToast('Audio uploaded successfully!', 'success');
            onUploadSuccess(res.data);
        }
    } catch (err) {
        console.error(err);
        showToast('Upload failed', 'error');
    } finally {
        elements.btnUploadServer.innerHTML = originalText;
        elements.btnUploadServer.disabled = false;
    }
}

// B. Implement saveVoice (Upload + Save)
async function saveVoiceAndUpload(name) {
    if (!state.audioBlob) return;

    // UI Loading state (Save button)
    const btnSave = document.getElementById('btn-confirm-save');
    const originalText = btnSave.innerHTML;
    btnSave.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';
    btnSave.disabled = true;

    // Also disable upload button to prevent double actions
    elements.btnUploadServer.disabled = true;

    try {
        // 1. Upload File first
        const formData = new FormData();
        formData.append('file', state.audioBlob, 'recording.wav');

        const uploadRes = await axios.post(`${state.backendUrl}/api/upload`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' }
        });

        const sessionId = uploadRes.data.session_id;
        state.sessionId = sessionId; // Valid session now

        // 2. Create Voice
        const voiceData = new FormData();
        voiceData.append('voice_name', name);
        voiceData.append('session_id', sessionId);

        const voiceRes = await axios.post(`${state.backendUrl}/api/voices`, voiceData);

        // Success
        await fetchVoices(); // Refresh list

        // Auto-select the new voice
        const newVoice = state.savedVoices.find(v => (v.id || v._id) === voiceRes.data.voice_id);
        if (newVoice) selectVoice(newVoice);

        window.closeAllModals();
        showToast('Voice saved and selected!', 'success');
        document.getElementById('save-voice-name').value = '';

        // Trigger UI update for Step 2
        onUploadSuccess(uploadRes.data);

    } catch (err) {
        console.error(err);
        showToast(err.response?.data?.detail || 'Failed to save voice', 'error');
    } finally {
        btnSave.innerHTML = originalText;
        btnSave.disabled = false;
        elements.btnUploadServer.disabled = false;
    }
}

function onUploadSuccess(data) {
    // Shared logic for post-upload UI updates
    elements.card2.classList.remove('disabled-card');
    elements.card2.scrollIntoView({ behavior: 'smooth' });
    elements.btnClone.disabled = false;

    // Fake quality info if needed
    // (Preserve existing logic if any, but since I'm rewriting, I'll add basic check or none if not needed)
    // The previous code had some hintEl logic, let's omit if not critical or re-add basic toast
}

async function startCloning() {
    if (!state.sessionId) return;

    elements.btnClone.disabled = true;
    elements.btnClone.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Processing...';

    // Start visual progress
    // Note: The backend handles speaker embedding extraction implicitly during upload/synthesis.
    // This step is now purely a visual transition to improve UX.
    let progress = 0;
    const interval = setInterval(() => {
        progress += 1;
        updateProgressUI(progress);
        if (progress >= 100) clearInterval(interval);
    }, 60);

    // When animation finishes
    setTimeout(() => {
        updateProgressUI(100);
        showToast('Voice Model Ready!', 'success');

        // Enable next step
        elements.card3.classList.remove('disabled-card');
        elements.card3.scrollIntoView({ behavior: 'smooth' });
        elements.btnGenerate.disabled = false;

        elements.btnClone.innerHTML = '<i class="fa-solid fa-check"></i> Cloned';

        // Enable save button if user logged in
        if (state.user) {
            renderVoices(); // re-runs logic to check limits and enable button

            // Auto-Save Logic
            try {
                // Check current voice count from state (already fetched)
                // If we want to be super safe, we could refetch, but state.savedVoices should be up to date from checkAuthStatus/fetchVoices
                // Fix Bug 1: Skip if using saved voice
                if (state.savedVoices.length < 2 && !state.selectedVoiceId) {
                    // Open the save prompt
                    window.openModal('modal-save-voice');
                }
            } catch (e) {
                console.error("Auto-save prompt failed", e);
            }
        }
    }, 6100);
}

function updateProgressUI(percent) {
    elements.cloneProgress.style.width = `${percent}%`;
    elements.clonePercent.innerText = `${percent}%`;

    // Active classes for steps
    if (percent > 10) document.getElementById('step-extract').classList.add('active');
    if (percent > 40) {
        document.getElementById('step-extract').classList.add('completed');
        document.getElementById('step-train').classList.add('active');
    }
    if (percent > 80) {
        document.getElementById('step-train').classList.add('completed');
        document.getElementById('step-save').classList.add('active');
    }
    if (percent === 100) {
        document.getElementById('step-save').classList.add('completed');
    }
}

async function generateSpeech() {
    const text = elements.ttsInput.value;
    if (!text.trim()) {
        showToast('Please enter some text', 'error');
        return;
    }

    elements.btnGenerate.disabled = true;
    elements.btnGenerate.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Generating...';

    const formData = new FormData();
    // Fix Bug 3: Helper logic for saved vs new voices
    if (state.selectedVoiceId) {
        // Saved voice flow: Send voice_id, empty session_id
        formData.append('voice_id', state.selectedVoiceId);
        formData.append('session_id', '');
    } else {
        // New/guest voice flow: Send session_id, empty voice_id
        formData.append('session_id', state.sessionId);
        formData.append('voice_id', '');
    }

    formData.append('text', text);
    formData.append('style', state.selectedEmotion);

    try {
        const res = await axios.post(`${state.backendUrl}/api/synthesize`, formData);

        const audioUrl = res.data.audio_url;

        // Setup Result Player
        // Move event listener BEFORE load to capture ready event properly
        wavesurferResult.on('ready', () => {
            updateResultTime();
        });

        wavesurferResult.on('audioprocess', () => {
            updateResultTime();
        });

        wavesurferResult.load(audioUrl);
        elements.resultArea.classList.remove('hidden');

        // Download link
        elements.btnDownload.onclick = () => {
            const tempLink = document.createElement('a');
            tempLink.href = audioUrl;
            tempLink.download = `voice_clone_${Date.now()}.wav`;
            tempLink.click();
        };

    } catch (err) {
        console.error(err);
        if (err.response) {
            // Server responded with a status code out of range of 2xx
            showToast(`Server Error (${err.response.status}): ${err.response.data.detail || 'Processing failed'}`, 'error');
        } else if (err.request) {
            // Request was made but no response received
            showToast('Network Error: Could not connect to backend.', 'error');
        } else {
            showToast('An unexpected error occurred.', 'error');
        }
    } finally {
        elements.btnGenerate.disabled = false;
        elements.btnGenerate.innerHTML = 'Generate Audio <i class="fa-solid fa-wand-magic-sparkles"></i>';
    }
}

function updateResultTime() {
    const dura = wavesurferResult.getDuration();
    const curr = wavesurferResult.getCurrentTime();

    // Show current / total
    const m = Math.floor(curr / 60);
    const s = Math.floor(curr % 60);
    const dm = Math.floor(dura / 60);
    const ds = Math.floor(dura % 60);

    // Format: 00:00 / 00:00
    if (dura === Infinity || isNaN(dura)) {
        elements.resultTime.innerText = "00:00";
    } else {
        elements.resultTime.innerText = `${m}:${s.toString().padStart(2, '0')} / ${dm}:${ds.toString().padStart(2, '0')}`;
    }
}

// Toast Notification
function showToast(msg, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `
        <i class="fa-solid ${type === 'success' ? 'fa-circle-check' : type === 'error' ? 'fa-circle-exclamation' : 'fa-info-circle'}"></i>
        <span>${msg}</span>
    `;

    document.getElementById('toast-container').appendChild(toast);

    setTimeout(() => {
        toast.style.animation = 'slideIn 0.3s reverse forwards';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// =========================================
// AUTH & VOICE LOGIC
// =========================================

function setupAuthListeners() {
    // Dropdown Toggle
    elements.userMenuBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        elements.userDropdown.classList.toggle('hidden');
    });

    // Close Dropdown on outside click
    document.addEventListener('click', (e) => {
        if (!elements.userDropdown.classList.contains('hidden') &&
            !elements.userDropdown.contains(e.target) &&
            !elements.userMenuBtn.contains(e.target)) {
            elements.userDropdown.classList.add('hidden');
        }
    });

    // Modal controls
    window.openModal = (modalId) => {
        elements.modalOverlay.classList.remove('hidden');
        document.querySelectorAll('.modal').forEach(m => m.classList.add('hidden'));
        document.getElementById(modalId).classList.remove('hidden');
    };

    window.closeAllModals = () => {
        elements.modalOverlay.classList.add('hidden');
        document.querySelectorAll('.modal').forEach(m => m.classList.add('hidden'));

        // Fix Bug 2: If user cancels save but we have a valid session, proceed to step 2/3
        if (state.sessionId) {
            // If at step 1 (Upload done), enable Step 2
            if (elements.card2.classList.contains('disabled-card')) {
                elements.card2.classList.remove('disabled-card');
                elements.btnClone.disabled = false;
            }

            // Unlock generation step as well (for guest flow continuation)
            elements.card3.classList.remove('disabled-card');
            elements.btnGenerate.disabled = false;
        }
    };

    window.switchModal = (modalId) => {
        document.querySelectorAll('.modal').forEach(m => m.classList.add('hidden'));
        document.getElementById(modalId).classList.remove('hidden');
    };

    // Close on overlay click
    elements.modalOverlay.addEventListener('click', (e) => {
        if (e.target === elements.modalOverlay) window.closeAllModals();
    });

    // Login Form
    elements.formLogin.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('login-email').value;
        const password = document.getElementById('login-password').value;
        await login(email, password);
    });

    // Signup Form
    elements.formSignup.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('signup-email').value;
        const password = document.getElementById('signup-password').value;
        const username = document.getElementById('signup-username').value;
        await register(email, password, username);
    });

    // Logout
    elements.btnLogout.addEventListener('click', logout);

    // Save Voice (On Upload Step)
    elements.formSaveVoice.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.getElementById('save-voice-name').value;
        // Check if we have audio blob (Upload Step Save)
        if (state.audioBlob && !state.sessionId) {
            await saveVoiceAndUpload(name);
        } else {
            // Fallback for old save flow (if any remnants) or just use saveVoice
            // But valid flow now is Upload -> Save, so audioBlob should exist.
            // If we are saving *after* cloning (which we removed), sessionId would exist.
            // But we removed `btnSaveVoice` from UI. The only way to open modal is via `uploadToServer`.
            await saveVoiceAndUpload(name);
        }
    });

    // ===============================
    // SKIP SAVE → CONTINUE TO CLONING
    // ===============================
    document.getElementById('btn-skip-save')?.addEventListener('click', () => {
        // Close modal
        window.closeAllModals();

        // If upload already succeeded
        if (state.sessionId) {
            // Enable Step 2 (Cloning)
            elements.card2.classList.remove('disabled-card');
            elements.btnClone.disabled = false;

            // Also unlock Step 3 (Generation) - User requirement
            elements.card3.classList.remove('disabled-card');
            elements.btnGenerate.disabled = false;

            // UX
            elements.card2.scrollIntoView({ behavior: 'smooth' });

            showToast('Voice not saved. You can continue cloning.', 'info');
        } else {
            // If we skipped before upload (shouldn't happen in current flow, but if it does)
            // We logic handled in saveVoiceAndUpload calls modal first? 
            // No, uploadToServer calls modal ONLY if state.user.
            // But uploadToServer logic: if user && < 2 voices -> openModal.
            // Upload hasn't happened yet!
            // So sessionId is null.
            // This listener needs to TRIGGER upload if sessionId is null.
            // Wait, previous iteration I implemented `closeModalAndSkipSave` for this.
            // User's request explicitly says: "If upload already succeeded".
            // But in `uploadToServer`, upload hasn't run yet if we opened modal.
            // I must ensure this button handles the "Guest Upload" if session is missing.
            // User request code: assumes upload already succeeded.
            // I will add the fallback logic just in case:
            if (!state.sessionId && state.audioBlob) {
                performUpload();
            }
        }
    });
}

// Auth Actions
async function checkAuthStatus() {
    if (state.token) {
        // Set default header
        axios.defaults.headers.common['Authorization'] = `Bearer ${state.token}`;
        try {
            const res = await axios.get(`${state.backendUrl}/api/me`);
            state.user = res.data;
            updateAuthUI();
            fetchVoices();
        } catch (err) {
            console.error('Auth check failed', err);
            // Invalid token
            logout();
        }
    } else {
        updateAuthUI();
    }
}

async function register(email, password, username) {
    try {
        const formData = new FormData();
        formData.append('email', email);
        formData.append('password', password);
        if (username) formData.append('username', username);

        const res = await axios.post(`${state.backendUrl}/api/register`, formData);
        showToast('Account created! Logging in...', 'success');
        await login(email, password);
    } catch (err) {
        showToast(err.response?.data?.detail || 'Registration failed', 'error');
    }
}

async function login(email, password) {
    try {
        const formData = new FormData();
        formData.append('email', email);
        formData.append('password', password);

        const res = await axios.post(`${state.backendUrl}/api/login`, formData);

        state.token = res.data.access_token;
        localStorage.setItem('auth_token', state.token);
        axios.defaults.headers.common['Authorization'] = `Bearer ${state.token}`;

        // Get user info
        await checkAuthStatus();

        window.closeAllModals();
        showToast('Logged in successfully', 'success');

    } catch (err) {
        showToast(err.response?.data?.detail || 'Login failed', 'error');
    }
}

function logout() {
    state.user = null;
    state.token = null;
    state.savedVoices = [];

    localStorage.removeItem('auth_token');

    // ✅ HARD REMOVE
    delete axios.defaults.headers.common.Authorization;

    updateAuthUI();
    showToast('Logged out', 'info');
    elements.userDropdown.classList.add('hidden');
}

function updateAuthUI() {
    if (state.user) {
        elements.authGuest.classList.add('hidden');
        elements.authUser.classList.remove('hidden');
        elements.userDisplayName.innerText = state.user.username || state.user.email.split('@')[0];
    } else {
        elements.authGuest.classList.remove('hidden');
        elements.authUser.classList.add('hidden');
    }

    // Update Char Limits logic visual if needed (handled in input listener)
}

// Voice Management
async function fetchVoices() {
    if (!state.user) return;
    try {
        const res = await axios.get(`${state.backendUrl}/api/voices`);
        state.savedVoices = res.data.voices; // Note: API returns {voices: [...]}
        renderVoices();
    } catch (err) {
        console.error('Failed to fetch voices', err);
    }
}

function renderVoices() {
    const list = elements.voicesList;
    list.innerHTML = '';

    // elements.voiceCountBadge.innerText = `${state.savedVoices.length}/2`; // Removed from header in new design

    if (state.savedVoices.length === 0) {
        list.innerHTML = '<div class="dropdown-empty">No voices saved</div>';
    } else {
        state.savedVoices.forEach(voice => {
            // voice object keys match backend: voice_name, created_at, id (or _id), duration
            const voiceId = voice.id || voice._id;
            const voiceName = voice.voice_name || voice.name;
            const isSelected = state.selectedVoiceId === voiceId;
            const duration = voice.duration ? Math.round(voice.duration) + 's' : '';

            const el = document.createElement('div');
            el.className = `dropdown-voice-item ${isSelected ? 'selected' : ''}`;
            el.onclick = (e) => {
                // Prevent trigering if delete button clicked
                if (e.target.closest('.btn-icon')) return;
                selectVoice(voice);
            };

            el.innerHTML = `
                <div class="voice-info-col">
                    <span class="dropdown-voice-name">${voiceName}</span>
                    <span class="voice-meta-small">
                        <i class="fa-regular fa-clock"></i> ${duration}
                    </span>
                </div>
                <div class="dropdown-voice-actions">
                    ${isSelected ? '<i class="fa-solid fa-check" style="color:var(--primary); margin-right:5px;"></i>' : ''}
                    <button class="btn-icon" onclick="deleteVoice('${voiceId}')" title="Delete">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </div>
            `;
            list.appendChild(el);
        });
    }

    // Update Footer text based on limit
    const footerText = document.querySelector('.dropdown-footer-text');
    if (footerText) {
        if (state.savedVoices.length >= 2) {
            footerText.style.color = 'var(--danger)';
            footerText.innerText = 'Free Tier: Max 2 Voices Reached';
        } else {
            footerText.style.color = 'var(--text-secondary)';
            footerText.innerText = 'Free Tier: Max 2 Voices';
        }
    }
}

async function saveVoice(name) {
    if (!state.sessionId) return;

    try {
        const formData = new FormData();
        formData.append('voice_name', name);
        formData.append('session_id', state.sessionId);

        await axios.post(`${state.backendUrl}/api/voices`, formData);

        window.closeAllModals();
        showToast('Voice saved successfully', 'success');
        document.getElementById('save-voice-name').value = '';

        fetchVoices();

    } catch (err) {
        showToast(err.response?.data?.detail || 'Failed to save voice', 'error');
    }
}

async function deleteVoice(voiceId) {
    if (!confirm('Are you sure you want to delete this voice?')) return;

    try {
        await axios.delete(`${state.backendUrl}/api/voices/${voiceId}`);
        showToast('Voice deleted', 'info');
        fetchVoices();
    } catch (err) {
        showToast('Failed to delete voice', 'error');
    }
}

async function selectVoice(voice) {
    const voiceId = voice.id || voice._id;
    state.selectedVoiceId = voiceId;

    // 1. Update UI to show selected voice
    // Remove 'selected' class from all
    document.querySelectorAll('.dropdown-voice-item').forEach(el => el.classList.remove('selected'));
    // Add to current (will be re-rendered significantly but for immediate feedback)
    renderVoices(); // Rerender to show checkmark and styling

    // 2. Mock Session ID for "Saved Voice Mode"
    // We use a prefix so we know it's not a real temp session
    state.sessionId = `saved_${voiceId}`;

    // 3. Update Step 1 (Upload Section) to look "done"
    elements.dropZone.classList.add('hidden');
    document.getElementById('file-info').classList.remove('hidden');
    document.getElementById('filename').innerHTML = `<strong>Selected Voice:</strong> ${voice.voice_name || voice.name}`;

    // Update "Upload" button to reflect state
    elements.btnUploadServer.disabled = true;
    elements.btnUploadServer.innerHTML = '<i class="fa-solid fa-check"></i> Voice Selected';

    // 4. Enable Step 2 (Cloning) & Step 3 (Generation)
    // Since it's a saved voice, "Cloning" is technically done. 
    // We can either skip to Step 3 or just enable Step 3.
    // The user flow wants "Start Cloning" -> "Cloned".

    // Let's enable Step 2 and simulate "Already Cloned" state
    elements.card2.classList.remove('disabled-card');
    elements.btnClone.disabled = false;
    elements.btnClone.innerHTML = '<i class="fa-solid fa-check"></i> Voice Ready';

    elements.card3.classList.remove('disabled-card');
    elements.btnGenerate.disabled = false;

    // 5. Hide Dropdown
    elements.userDropdown.classList.add('hidden');

    // 6. Scroll to Generate Step
    elements.card3.scrollIntoView({ behavior: 'smooth' });

    showToast(`Voice "${voice.voice_name || voice.name}" selected`, 'success');

    // Optional: Load waveform if backend gives URL
    // We would need to call the new endpoint /api/voice_file/_id
    // to get the playable URL.
    try {
        const res = await axios.get(`${state.backendUrl}/api/voice_file/${voiceId}`);
        if (res.data.url) {
            // Can load into wavesurferRecord if desired, or a mini player
            // For now, just having it selected is enough
        }
    } catch (e) { console.error("Could not fetch voice file details", e); }
}

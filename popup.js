let ws = null;
let currentRotation = -90; // Default rotation
let isFullscreen = false;
let fpsCounter = 0;
let lastFpsUpdate = Date.now();
let reconnectAttempts = 0;
const maxReconnectAttempts = 5;

// DOM Elements
const videoFeed = document.getElementById('videoFeed');
const videoContainer = document.getElementById('videoContainer');
const videoOverlay = document.getElementById('videoOverlay');
const statusBadge = document.getElementById('statusIndicator');
const statusText = statusBadge.querySelector('.status-text');
const serverUrlInput = document.getElementById('serverUrl');
const connectBtn = document.getElementById('connectBtn');
const disconnectBtn = document.getElementById('disconnectBtn');
const rotateBtn = document.getElementById('rotateBtn');
const fullscreenBtn = document.getElementById('fullscreenBtn');
const resolutionDisplay = document.getElementById('resolution');
const fpsDisplay = document.getElementById('fps');

// Initialize
function init() {
    loadSettings();
    setupEventListeners();
}

function setupEventListeners() {
    // Save URL on change
    serverUrlInput.addEventListener('change', () => {
        chrome.storage.local.set({ serverUrl: serverUrlInput.value });
    });

    // Connection controls
    connectBtn.addEventListener('click', () => {
        const url = serverUrlInput.value.trim();
        if (url) connectToServer(url);
    });

    disconnectBtn.addEventListener('click', disconnectFromServer);

    // Rotation control
    rotateBtn.addEventListener('click', () => {
        currentRotation = (currentRotation + 90) % 360;
        updateVideoTransform();
    });

    // Fullscreen control
    fullscreenBtn.addEventListener('click', toggleFullscreen);

    // Auto-connect
    chrome.storage.local.get(['autoConnect', 'serverUrl'], (result) => {
        if (result.autoConnect && result.serverUrl) {
            connectToServer(result.serverUrl);
        }
    });

    // Listen for metadata
    videoFeed.addEventListener('loadedmetadata', updateVideoInfo);
}

function loadSettings() {
    chrome.storage.local.get(['serverUrl'], (result) => {
        if (result.serverUrl) serverUrlInput.value = result.serverUrl;
    });
}

function connectToServer(url) {
    updateStatus('connecting', 'Connecting...');
    setControlsState(true);

    // Handle Direct HTTP/MJPEG Stream
    if (url.startsWith('http://') || url.startsWith('https://')) {
        console.log('Connecting via Direct Stream:', url);
        setupVideoStream(url);
        return;
    }

    // Handle WebSocket
    try {
        ws = new WebSocket(url);

        ws.onopen = () => {
            console.log('WebSocket Connected');
            updateStatus('connected', 'Connected');
            reconnectAttempts = 0;
            ws.send(JSON.stringify({ type: 'request_stream' }));
        };

        ws.onmessage = (event) => {
            handleMessage(event.data);
        };

        ws.onerror = (error) => {
            console.error('WebSocket Error:', error);
            updateStatus('disconnected', 'Connection Error');
        };

        ws.onclose = () => {
            console.log('WebSocket Closed');
            updateStatus('disconnected', 'Disconnected');
            setControlsState(false);

            if (reconnectAttempts < maxReconnectAttempts) {
                reconnectAttempts++;
                setTimeout(() => connectToServer(url), 2000);
            }
        };
    } catch (e) {
        console.error('Connection Failed:', e);
        updateStatus('disconnected', 'Failed to Connect');
        setControlsState(false);
    }
}

function disconnectFromServer() {
    if (ws) {
        ws.close();
        ws = null;
    }

    // Stop MJPEG stream
    const imgElement = document.getElementById('mjpegStream');
    if (imgElement) {
        imgElement.src = '';
        imgElement.remove();
    }

    videoFeed.srcObject = null;
    videoOverlay.classList.remove('hidden'); // Show placeholder

    updateStatus('disconnected', 'Disconnected');
    setControlsState(false);
    resolutionDisplay.textContent = '-';
    fpsDisplay.textContent = '-';
}

function setControlsState(isConnected) {
    connectBtn.disabled = isConnected;
    disconnectBtn.disabled = !isConnected;
    serverUrlInput.disabled = isConnected;
}

function handleMessage(data) {
    if (typeof data === 'string') {
        const msg = JSON.parse(data);
        if (msg.type === 'status') console.log('Status:', msg.data);
        else if (msg.type === 'stream_url') setupVideoStream(msg.url);
    }
}

function setupVideoStream(streamUrl) {
    // Check if direct MJPEG stream (based on URL or previous logic)
    // We'll prioritize the IMG element approach for MJPEG as it's more stable

    let imgElement = document.getElementById('mjpegStream');
    if (!imgElement) {
        imgElement = document.createElement('img');
        imgElement.id = 'mjpegStream';
        videoContainer.appendChild(imgElement);
    }

    // Reset video state
    videoFeed.style.display = 'none';
    imgElement.style.display = 'block';
    videoOverlay.classList.add('hidden'); // Hide placeholder

    // Apply current rotation
    updateVideoTransform();

    // Start Stream
    imgElement.src = streamUrl;

    imgElement.onload = () => {
        updateStatus('connected', 'Streaming');
        if (imgElement.naturalWidth) {
            resolutionDisplay.textContent = `${imgElement.naturalWidth}x${imgElement.naturalHeight}`;
        }
        updateFPS();
    };

    imgElement.onerror = () => {
        updateStatus('disconnected', 'Stream Error');
        videoOverlay.classList.remove('hidden');
    };
}

function updateVideoTransform() {
    const element = document.getElementById('mjpegStream') || videoFeed;
    if (element) {
        element.style.transform = `rotate(${currentRotation}deg)`;

        // Adjust object-fit based on rotation to prevent cropping/stretching
        // If 90 or 270 deg, we might want to ensure it fits within the container differently
        // For now 'contain' handles it best
    }
}

function toggleFullscreen() {
    const streamUrl = serverUrlInput.value.trim();
    if (!streamUrl) return;

    // Use built-in Chrome tabs API to open fullscreen view
    const url = `fullscreen.html?url=${encodeURIComponent(streamUrl)}&rotation=${currentRotation}`;
    chrome.tabs.create({ url: url });
}

function updateStatus(state, text) {
    // Reset classes
    statusBadge.className = 'status-badge';

    // Add new state class
    if (state === 'connected') statusBadge.classList.add('connected');
    else if (state === 'connecting') statusBadge.classList.add('connecting');
    else statusBadge.classList.add('disconnected');

    statusText.textContent = text;
}

function updateFPS() {
    fpsCounter++;
    const now = Date.now();
    const elapsed = now - lastFpsUpdate;

    if (elapsed >= 1000) {
        fpsDisplay.textContent = Math.round((fpsCounter * 1000) / elapsed);
        fpsCounter = 0;
        lastFpsUpdate = now;
    }
}

function updateVideoInfo() {
    if (videoFeed.videoWidth) {
        resolutionDisplay.textContent = `${videoFeed.videoWidth}x${videoFeed.videoHeight}`;
    }
}

// Start
init();

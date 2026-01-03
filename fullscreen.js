// Get URL params
const params = new URLSearchParams(window.location.search);
const streamUrl = params.get('url');
const initialRotation = parseInt(params.get('rotation') || '-90');

let currentRotation = initialRotation;
let ws = null;
const container = document.getElementById('streamContainer');
const rotateBtn = document.getElementById('rotateBtn');
const closeBtn = document.getElementById('closeBtn');

function log(msg) {
    const overlay = document.getElementById('debugOverlay');
    if (overlay) overlay.textContent = msg;
    console.log(msg);
}

function init() {
    // Add event listeners
    rotateBtn.addEventListener('click', () => {
        currentRotation = (currentRotation + 90) % 360;
        updateRotation();
    });

    closeBtn.addEventListener('click', () => {
        window.close();
    });

    // Start stream
    if (streamUrl) {
        if (streamUrl.startsWith('ws://') || streamUrl.startsWith('wss://')) {
            startWebSocketStream(streamUrl);
        } else {
            createMjpegStream(streamUrl);
        }
    } else {
        document.body.innerHTML = '<h1 style="color:white;font-family:sans-serif;">No stream URL found</h1>';
    }
}

function updateRotation() {
    const img = document.getElementById('mjpegStream');
    if (img) {
        img.style.transform = `rotate(${currentRotation}deg)`;
    }
}

// MJPEG Stream Handler (HTTP)
function createMjpegStream(url) {
    log('Loading MJPEG: ' + url);

    const img = document.createElement('img');
    img.id = 'mjpegStream';
    img.style.transform = `rotate(${currentRotation}deg)`;
    img.alt = "Camera Stream Loading...";

    img.onload = () => log('Stream Active (MJPEG)');
    img.onerror = () => handleError(url);

    img.src = url;
    container.innerHTML = '';
    container.appendChild(img);
}

// WebSocket Stream Handler
function startWebSocketStream(url) {
    log('Connecting WS: ' + url);

    try {
        ws = new WebSocket(url);

        ws.onopen = () => {
            log('WS Connected');
            ws.send(JSON.stringify({ type: 'request_stream' }));
        };

        ws.onmessage = (event) => {
            const data = event.data;
            if (typeof data === 'string') {
                const msg = JSON.parse(data);
                if (msg.type === 'stream_url') {
                    // Server returned a direct http stream url
                    createMjpegStream(msg.url);
                } else if (msg.type === 'error') {
                    handleError(msg.message);
                }
            } else if (data instanceof Blob) {
                // Handle binary frame
                handleBinaryFrame(data);
            }
        };

        ws.onerror = (e) => {
            console.error(e);
            handleError('WebSocket Error');
        };

        ws.onclose = () => log('WS Closed');
    } catch (e) {
        handleError(e.message);
    }
}

function handleBinaryFrame(blob) {
    // Create/update image from blob
    let img = document.getElementById('mjpegStream');
    if (!img) {
        img = document.createElement('img');
        img.id = 'mjpegStream';
        img.style.transform = `rotate(${currentRotation}deg)`;
        container.innerHTML = '';
        container.appendChild(img);
    }

    const url = URL.createObjectURL(blob);
    img.src = url;

    // Revoke old URL to prevent leak? 
    // Usually browser handles this for extensive updates better with direct assignment
    // But for blobs we should revoke if possible, though creating new object URLs at 30fps is heavy.
    // Ideally use ImageBitmap or similar, but img src blob is standard for simple approach along with gc.
    // Better yet: MJPEG via HTTP is preferred.

    img.onload = () => {
        log('Stream Active (WS-Blob)');
        URL.revokeObjectURL(url);
    };
}

function handleError(msg) {
    log('Error: ' + msg);
    document.body.innerHTML = `
        <div style="color: white; text-align: center; font-family: sans-serif;">
            <h2 style="color: #ef4444;">Stream Failed</h2>
            <p style="margin-top: 10px;">${msg}</p>
            <button onclick="location.reload()" style="margin-top: 15px; padding: 8px 16px; cursor: pointer;">Retry</button>
        </div>
    `;
}

// Run
document.addEventListener('DOMContentLoaded', init);

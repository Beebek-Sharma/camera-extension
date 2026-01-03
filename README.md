# 📱 Phone Webcam Viewer - Chrome Extension

A Chrome extension that displays your phone's webcam feed in the browser using a local Python WebSocket server.

## Features

- 🎥 Real-time phone camera streaming
- 🔄 Automatic reconnection
- 📊 FPS and resolution display
- 🎨 Modern, premium UI with glassmorphism effects
- ⚡ Low latency WebSocket streaming
- 🔒 Local network only (secure)

## Architecture

```
Phone Camera App → Python Server (WebSocket) → Chrome Extension
```

## Installation

### 1. Install Python Dependencies

```bash
cd d:\Ideas\camera
pip install -r requirements.txt
```

### 2. Install Chrome Extension

1. Open Chrome and navigate to `chrome://extensions/`
2. Enable **Developer mode** (toggle in top-right corner)
3. Click **Load unpacked**
4. Select the `d:\Ideas\camera` directory
5. The extension icon should appear in your toolbar

### 3. Set Up Phone Camera App

Choose one of these options to stream from your phone:

#### Option A: IP Webcam (Android) - Recommended

1. Install [IP Webcam](https://play.google.com/store/apps/details?id=com.pas.webcam) from Google Play Store
2. Open the app and scroll to the bottom
3. Tap **Start server**
4. Note the IP address shown (e.g., `http://192.168.1.100:8080`)
5. The video stream URL will be: `http://YOUR_PHONE_IP:8080/video`

#### Option B: DroidCam (Android/iOS)

1. Install [DroidCam](https://www.dev47apps.com/) on your phone
2. Install DroidCam client on your PC
3. Follow the app instructions to connect
4. Use the provided stream URL

#### Option C: Browser-based (Any Phone)

Use your phone's browser to access a WebRTC-based camera streaming page (requires custom implementation).

## Usage

### 1. Start the Python Server

```bash
python server.py
```

The server will start on `http://localhost:8080`

You should see:
```
INFO:     Started server process
INFO:     Waiting for application startup.
INFO:     Application startup complete.
INFO:     Uvicorn running on http://0.0.0.0:8080
```

### 2. Configure Stream URL (if using IP Webcam)

If you're using IP Webcam or another MJPEG stream, configure the server:

```bash
curl -X POST http://localhost:8080/configure \
  -H "Content-Type: application/json" \
  -d "{\"stream_url\": \"http://YOUR_PHONE_IP:8080/video\"}"
```

Or use Python:

```python
import requests
requests.post('http://localhost:8080/configure', 
              json={'stream_url': 'http://192.168.1.100:8080/video'})
```

### 3. Open the Extension

1. Click the extension icon in Chrome toolbar
2. The popup will open showing the video player
3. Click **Connect** button
4. Your phone's camera feed should appear!

## Configuration

### Change Server URL

In the extension popup, you can modify the server URL:
- Default: `ws://localhost:8080/ws`
- For remote access: `ws://YOUR_PC_IP:8080/ws`

The URL is automatically saved in browser storage.

## Troubleshooting

### Extension shows "Disconnected"

- Make sure the Python server is running
- Check that the server URL is correct
- Verify firewall isn't blocking port 8080

### No video feed appears

- Ensure your phone camera app is streaming
- Check that phone and PC are on the same network
- Verify the stream URL is configured correctly
- Check server logs for errors

### "Connection Error"

- The server might not be running
- Port 8080 might be in use by another application
- Try restarting the server

### Phone can't connect

- Make sure phone and PC are on the same WiFi network
- Check your firewall settings
- Try accessing `http://YOUR_PC_IP:8080` from phone browser

## API Endpoints

### WebSocket Endpoints

- `ws://localhost:8080/ws` - Chrome extension client connection
- `ws://localhost:8080/phone` - Phone camera stream input

### HTTP Endpoints

- `GET /` - Server status
- `POST /configure` - Configure phone stream URL

## Development

### Project Structure

```
d:\Ideas\camera\
├── manifest.json       # Chrome extension manifest
├── popup.html         # Extension popup UI
├── popup.css          # Styling
├── popup.js           # Frontend logic
├── background.js      # Service worker
├── server.py          # Python WebSocket server
├── requirements.txt   # Python dependencies
├── icon16.png         # Extension icon (16x16)
├── icon48.png         # Extension icon (48x48)
├── icon128.png        # Extension icon (128x128)
└── README.md          # This file
```

### Server Architecture

The Python server uses:
- **FastAPI** - Modern web framework
- **WebSockets** - Real-time bidirectional communication
- **aiohttp** - Async HTTP client for fetching streams
- **uvicorn** - ASGI server

## Security Notes

- This extension only works with local servers (localhost)
- For production use, implement proper authentication
- Use HTTPS/WSS for remote connections
- Never expose the server to the public internet without security measures

## License

MIT License - Feel free to modify and use as needed!

## Support

For issues or questions, please check:
1. Server logs in the terminal
2. Chrome DevTools console (F12 in popup)
3. Network connectivity between phone and PC

---

**Enjoy streaming your phone camera! 📱✨**

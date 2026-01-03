import asyncio
import json
import logging
from typing import Set
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
import aiohttp
import uvicorn

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="Phone Webcam Server")

# CORS configuration for Chrome extension
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Store active WebSocket connections
active_connections: Set[WebSocket] = set()

# Phone camera stream URL (configurable)
phone_stream_url = None
stream_session = None


class ConnectionManager:
    def __init__(self):
        self.active_connections: Set[WebSocket] = set()

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.add(websocket)
        logger.info(f"Client connected. Total connections: {len(self.active_connections)}")

    def disconnect(self, websocket: WebSocket):
        self.active_connections.discard(websocket)
        logger.info(f"Client disconnected. Total connections: {len(self.active_connections)}")

    async def broadcast(self, message: bytes):
        """Broadcast binary data to all connected clients"""
        disconnected = set()
        for connection in self.active_connections:
            try:
                await connection.send_bytes(message)
            except Exception as e:
                logger.error(f"Error sending to client: {e}")
                disconnected.add(connection)
        
        # Remove disconnected clients
        for conn in disconnected:
            self.disconnect(conn)

    async def send_json(self, websocket: WebSocket, data: dict):
        """Send JSON message to a specific client"""
        try:
            await websocket.send_json(data)
        except Exception as e:
            logger.error(f"Error sending JSON: {e}")


manager = ConnectionManager()


@app.get("/")
async def root():
    return {
        "status": "running",
        "service": "Phone Webcam Server",
        "connections": len(manager.active_connections),
        "stream_configured": phone_stream_url is not None
    }


@app.post("/configure")
async def configure_stream(config: dict):
    """Configure the phone camera stream URL"""
    global phone_stream_url
    phone_stream_url = config.get("stream_url")
    logger.info(f"Stream URL configured: {phone_stream_url}")
    return {"status": "configured", "stream_url": phone_stream_url}


@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    """WebSocket endpoint for Chrome extension clients"""
    await manager.connect(websocket)
    
    try:
        # Send initial status
        await manager.send_json(websocket, {
            "type": "status",
            "data": {
                "connected": True,
                "stream_available": phone_stream_url is not None
            }
        })
        
        # If stream URL is configured, send it to the client
        if phone_stream_url:
            await manager.send_json(websocket, {
                "type": "stream_url",
                "url": phone_stream_url
            })
        
        # Keep connection alive and handle incoming messages
        while True:
            try:
                data = await websocket.receive_text()
                message = json.loads(data)
                
                if message.get("type") == "request_stream":
                    logger.info("Client requested stream")
                    if phone_stream_url:
                        await manager.send_json(websocket, {
                            "type": "stream_url",
                            "url": phone_stream_url
                        })
                    else:
                        await manager.send_json(websocket, {
                            "type": "error",
                            "message": "No stream configured. Please set up your phone camera app."
                        })
                
            except WebSocketDisconnect:
                break
            except json.JSONDecodeError:
                logger.error("Invalid JSON received")
            except Exception as e:
                logger.error(f"Error processing message: {e}")
                break
    
    finally:
        manager.disconnect(websocket)


@app.websocket("/phone")
async def phone_stream_endpoint(websocket: WebSocket):
    """WebSocket endpoint for phone camera app to send video stream"""
    await websocket.accept()
    logger.info("Phone camera connected")
    
    try:
        while True:
            # Receive video frame from phone
            data = await websocket.receive_bytes()
            
            # Broadcast to all connected Chrome extension clients
            await manager.broadcast(data)
            
    except WebSocketDisconnect:
        logger.info("Phone camera disconnected")
    except Exception as e:
        logger.error(f"Error in phone stream: {e}")


async def fetch_mjpeg_stream():
    """Fetch MJPEG stream from phone camera app (e.g., IP Webcam)"""
    global stream_session
    
    if not phone_stream_url:
        logger.warning("No stream URL configured")
        return
    
    try:
        stream_session = aiohttp.ClientSession()
        async with stream_session.get(phone_stream_url) as response:
            logger.info(f"Connected to phone stream: {phone_stream_url}")
            
            # Read MJPEG stream
            boundary = None
            buffer = b""
            
            async for chunk in response.content.iter_any():
                buffer += chunk
                
                # Parse MJPEG boundary
                if boundary is None:
                    if b"--" in buffer:
                        boundary_start = buffer.find(b"--")
                        boundary_end = buffer.find(b"\r\n", boundary_start)
                        if boundary_end != -1:
                            boundary = buffer[boundary_start:boundary_end]
                            logger.info(f"Detected boundary: {boundary}")
                
                # Extract JPEG frames
                if boundary and boundary in buffer:
                    parts = buffer.split(boundary)
                    for part in parts[:-1]:
                        # Find JPEG data
                        jpeg_start = part.find(b"\xff\xd8")  # JPEG start marker
                        jpeg_end = part.find(b"\xff\xd9")    # JPEG end marker
                        
                        if jpeg_start != -1 and jpeg_end != -1:
                            jpeg_data = part[jpeg_start:jpeg_end + 2]
                            # Broadcast frame to all clients
                            await manager.broadcast(jpeg_data)
                    
                    buffer = parts[-1]
    
    except Exception as e:
        logger.error(f"Error fetching stream: {e}")
    finally:
        if stream_session:
            await stream_session.close()


@app.on_event("startup")
async def startup_event():
    logger.info("Phone Webcam Server started")
    logger.info("WebSocket endpoint: ws://localhost:8080/ws")
    logger.info("Phone stream endpoint: ws://localhost:8080/phone")
    logger.info("Configure stream: POST http://localhost:8080/configure")


@app.on_event("shutdown")
async def shutdown_event():
    global stream_session
    if stream_session:
        await stream_session.close()
    logger.info("Server shutdown")


if __name__ == "__main__":
    uvicorn.run(
        app,
        host="0.0.0.0",
        port=8080,
        log_level="info"
    )

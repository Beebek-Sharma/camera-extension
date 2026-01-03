import requests

print("Testing server connection...\n")

# Test 1: Check if server is running
try:
    response = requests.get('http://localhost:8080/')
    print("✅ Server is running!")
    print(f"   Response: {response.json()}\n")
except Exception as e:
    print(f"❌ Server connection failed: {e}\n")

# Test 2: Check phone stream accessibility
phone_stream = "http://192.168.18.205:8080/video"
print(f"Testing phone stream: {phone_stream}")
try:
    response = requests.get(phone_stream, timeout=5, stream=True)
    print(f"✅ Phone stream is accessible!")
    print(f"   Status: {response.status_code}")
    print(f"   Content-Type: {response.headers.get('Content-Type')}\n")
except Exception as e:
    print(f"❌ Cannot access phone stream: {e}")
    print(f"   Make sure:")
    print(f"   1. IP Webcam app is running on your phone")
    print(f"   2. Phone and PC are on the same WiFi")
    print(f"   3. Use HTTP (not HTTPS) - try: http://192.168.18.205:8080/video\n")

# Test 3: Check configuration
try:
    response = requests.get('http://localhost:8080/')
    data = response.json()
    print("Current server configuration:")
    print(f"   Stream configured: {data.get('stream_configured')}")
    print(f"   Active connections: {data.get('connections')}")
except:
    pass

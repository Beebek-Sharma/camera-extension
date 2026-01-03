import requests

# Configure the server with your phone's IP
# Replace with your phone's IP (without https://, use http://)
phone_ip = "192.168.18.205"
stream_url = f"http://{phone_ip}:8080/video"

print(f"Configuring server with stream URL: {stream_url}")

response = requests.post(
    'http://localhost:8080/configure',
    json={'stream_url': stream_url}
)

print(f"Response: {response.json()}")
print("\nServer configured successfully!")
print(f"Stream URL: {stream_url}")
print("\nNow open the Chrome extension and click 'Connect'")

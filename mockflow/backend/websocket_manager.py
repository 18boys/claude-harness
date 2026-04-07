import json
from typing import Dict, List, Set
from fastapi import WebSocket


class ConnectionManager:
    """Manages WebSocket connections for real-time request push."""

    def __init__(self):
        # Map user_id -> list of dashboard WebSocket connections
        self.dashboard_connections: Dict[int, List[WebSocket]] = {}
        # Map session_id -> device WebSocket connection
        self.device_connections: Dict[str, WebSocket] = {}

    async def connect_dashboard(self, websocket: WebSocket, user_id: int):
        await websocket.accept()
        if user_id not in self.dashboard_connections:
            self.dashboard_connections[user_id] = []
        self.dashboard_connections[user_id].append(websocket)

    def disconnect_dashboard(self, websocket: WebSocket, user_id: int):
        if user_id in self.dashboard_connections:
            connections = self.dashboard_connections[user_id]
            if websocket in connections:
                connections.remove(websocket)

    async def connect_device(self, websocket: WebSocket, session_id: str):
        await websocket.accept()
        self.device_connections[session_id] = websocket

    def disconnect_device(self, session_id: str):
        self.device_connections.pop(session_id, None)

    async def broadcast_to_user(self, user_id: int, message: dict):
        """Push a request log update to all dashboard connections for a user."""
        if user_id not in self.dashboard_connections:
            return
        dead_connections = []
        for ws in self.dashboard_connections[user_id]:
            try:
                await ws.send_json(message)
            except Exception:
                dead_connections.append(ws)
        for ws in dead_connections:
            self.dashboard_connections[user_id].remove(ws)

    async def send_to_device(self, session_id: str, message: dict):
        """Send a message to a specific device."""
        ws = self.device_connections.get(session_id)
        if ws:
            try:
                await ws.send_json(message)
            except Exception:
                self.disconnect_device(session_id)

    def is_device_online(self, session_id: str) -> bool:
        return session_id in self.device_connections


manager = ConnectionManager()

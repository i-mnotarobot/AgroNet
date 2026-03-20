import http from "http";
import { WebSocketServer, WebSocket } from "ws";
import app from "./app";
import { mqttManager } from "./lib/mqtt-manager";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error("PORT environment variable is required but was not provided.");
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

const server = http.createServer(app);

// WebSocket server — clients connect at /api/ws
const wss = new WebSocketServer({ server, path: "/api/ws" });

// Wire MQTT manager to broadcast to all connected WS clients
mqttManager.setBroadcaster((event) => {
  const msg = JSON.stringify(event);
  let sent = 0;
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(msg);
      sent++;
    }
  });
  if ((event as { type?: string }).type === "sensor_value") {
    console.log(`[WS] Broadcast sensor_value to ${sent} client(s)`);
  }
});

wss.on("connection", (ws, req) => {
  console.log(`[WS] Client connected from ${req.socket.remoteAddress} (total: ${wss.clients.size})`);

  // Send current MQTT status immediately when a client connects
  const { status, errorMessage, config } = mqttManager.getStatus();
  ws.send(JSON.stringify({ type: "status", payload: { status, errorMessage, config } }));

  ws.on("close", () => {
    console.log(`[WS] Client disconnected (remaining: ${wss.clients.size - 1})`);
  });
});

server.listen(port, () => {
  console.log(`[Server] Listening on port ${port}`);
  console.log(`[Server] WebSocket endpoint: ws://localhost:${port}/api/ws`);
});

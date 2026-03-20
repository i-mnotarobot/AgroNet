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
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(msg);
    }
  });
});

wss.on("connection", (ws) => {
  // Send current MQTT status immediately when a client connects
  const { status, errorMessage, config } = mqttManager.getStatus();
  ws.send(JSON.stringify({ type: "status", payload: { status, errorMessage, config } }));
});

server.listen(port, () => {
  console.log(`Server listening on port ${port}`);
});

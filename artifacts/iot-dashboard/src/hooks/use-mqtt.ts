import { useState, useEffect, useRef, useCallback } from "react";

export type MqttConnectionStatus = "disconnected" | "connecting" | "connected" | "error";

export interface MqttSettings {
  host: string;
  port: string;
  topic: string;
  username?: string;
  password?: string;
}

const STORAGE_KEY = "iot_mqtt_settings";

function loadSettings(): MqttSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      // Migrate old brokerUrl format
      if (parsed.brokerUrl && !parsed.host) {
        return { host: "", port: "1883", topic: parsed.topic ?? "", username: parsed.username, password: parsed.password };
      }
      return parsed;
    }
  } catch {}
  return { host: "", port: "1883", topic: "" };
}

function saveSettings(s: MqttSettings) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
}

function buildWsUrl(): string {
  const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${proto}//${window.location.host}/api/ws`;
}

export function useMqtt() {
  const [settings, setSettings] = useState<MqttSettings>(loadSettings);
  const [status, setStatus] = useState<MqttConnectionStatus>("disconnected");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [sensorValues, setSensorValues] = useState<Record<string, number>>({});
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearReconnect = () => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
  };

  // Open WebSocket to backend and listen for status + sensor_value events
  const openWs = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN || wsRef.current?.readyState === WebSocket.CONNECTING) return;

    const url = buildWsUrl();
    console.log("[WS] Connecting to", url);
    const ws = new WebSocket(url);

    ws.onopen = () => {
      console.log("[WS] Connected");
    };

    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data as string) as { type: string; payload: Record<string, unknown> };
        console.log("[WS] Message received:", msg.type, msg.payload);
        if (msg.type === "status") {
          setStatus(msg.payload.status as MqttConnectionStatus);
          setErrorMessage((msg.payload.errorMessage as string | null) ?? null);
        } else if (msg.type === "sensor_value") {
          const { channel, value } = msg.payload as { channel: string; value: number };
          console.log(`[WS] sensor_value channel=${channel} value=${value}`);
          setSensorValues((prev) => ({ ...prev, [channel]: value }));
        }
      } catch (e) {
        console.warn("[WS] Parse error", e);
      }
    };

    ws.onclose = (evt) => {
      console.log("[WS] Closed", evt.code, evt.reason);
      wsRef.current = null;
      // Auto-reconnect WebSocket every 3 seconds
      reconnectTimerRef.current = setTimeout(openWs, 3000);
    };

    ws.onerror = (evt) => {
      console.error("[WS] Error", evt);
      ws.close();
    };

    wsRef.current = ws;
  }, []);

  // Start WS connection on mount, clean up on unmount
  useEffect(() => {
    openWs();
    return () => {
      clearReconnect();
      wsRef.current?.close();
    };
  }, [openWs]);

  const connect = useCallback(async (newSettings: MqttSettings) => {
    saveSettings(newSettings);
    setSettings(newSettings);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/mqtt/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newSettings),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({})) as { error?: string };
        setErrorMessage(body.error ?? "Failed to send connect request.");
      }
    } catch (err) {
      setErrorMessage(`Network error: ${(err as Error).message}`);
    }
  }, []);

  const disconnect = useCallback(async () => {
    try {
      await fetch("/api/mqtt/disconnect", { method: "POST" });
    } catch {}
    setErrorMessage(null);
  }, []);

  return {
    settings,
    status,
    errorMessage,
    sensorValues,
    connect,
    disconnect,
  };
}

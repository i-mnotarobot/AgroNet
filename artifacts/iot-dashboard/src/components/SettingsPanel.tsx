import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { X, Wifi, WifiOff, Loader2, AlertCircle } from "lucide-react";
import { type MqttSettings, type MqttConnectionStatus } from "@/hooks/use-mqtt";
import { cn } from "@/lib/utils";

interface SettingsPanelProps {
  isOpen: boolean;
  onClose: () => void;
  settings: MqttSettings;
  status: MqttConnectionStatus;
  errorMessage: string | null;
  onConnect: (settings: MqttSettings) => void;
  onDisconnect: () => void;
}

const statusConfig: Record<MqttConnectionStatus, { label: string; color: string }> = {
  disconnected: { label: "Disconnected", color: "text-muted-foreground" },
  connecting: { label: "Connecting…", color: "text-amber-500" },
  connected: { label: "Connected", color: "text-green-500" },
  error: { label: "Connection error", color: "text-red-500" },
};

const inputClass = cn(
  "w-full px-4 py-3 rounded-xl bg-muted/40 border border-border",
  "text-foreground placeholder:text-muted-foreground text-sm",
  "focus:outline-none focus:ring-4 focus:ring-primary/15 focus:border-primary",
  "transition-all duration-200"
);

const inputErrorClass = "border-red-400 focus:ring-red-400/15 focus:border-red-400";

export function SettingsPanel({
  isOpen,
  onClose,
  settings,
  status,
  errorMessage,
  onConnect,
  onDisconnect,
}: SettingsPanelProps) {
  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<MqttSettings>({ defaultValues: settings });

  useEffect(() => {
    reset(settings);
  }, [settings, reset]);

  const host = watch("host") ?? "";
  const port = watch("port") ?? "";

  const onSubmit = (data: MqttSettings) => onConnect(data);

  if (!isOpen) return null;

  const { label: statusLabel, color: statusColor } = statusConfig[status];

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 z-40 bg-black/20 backdrop-blur-sm" onClick={onClose} />

      {/* Side panel */}
      <div className="fixed top-0 right-0 z-50 h-full w-full max-w-sm bg-white shadow-2xl shadow-black/10 flex flex-col">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-border/50">
          <div>
            <h2 className="text-lg font-bold text-foreground">MQTT Settings</h2>
            <div className={cn("flex items-center gap-1.5 mt-0.5", statusColor)}>
              {status === "connecting" ? (
                <Loader2 size={13} className="animate-spin" />
              ) : status === "connected" ? (
                <Wifi size={13} />
              ) : (
                <WifiOff size={13} />
              )}
              <span className="text-xs font-semibold">{statusLabel}</span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col flex-1 overflow-y-auto">
          <div className="flex-1 px-6 py-6 space-y-5">

            {/* Broker section label */}
            <div className="flex items-center gap-3">
              <div className="flex-1 h-px bg-border/50" />
              <span className="text-xs font-semibold text-muted-foreground/60 uppercase tracking-wider">Broker</span>
              <div className="flex-1 h-px bg-border/50" />
            </div>

            {/* Host + Port row */}
            <div className="flex gap-3">
              <div className="flex-[3] space-y-1.5">
                <label className="text-sm font-semibold text-foreground/80">Host</label>
                <input
                  {...register("host", { required: "Host is required" })}
                  placeholder="broker.hivemq.com"
                  autoComplete="off"
                  className={cn(inputClass, errors.host && inputErrorClass)}
                />
                {errors.host && (
                  <p className="text-red-500 text-xs pl-1">{errors.host.message}</p>
                )}
              </div>

              <div className="flex-1 space-y-1.5">
                <label className="text-sm font-semibold text-foreground/80">Port</label>
                <input
                  {...register("port", {
                    required: "Required",
                    validate: (v) => /^\d+$/.test(v) || "Numbers only",
                  })}
                  placeholder="8083"
                  autoComplete="off"
                  className={cn(inputClass, errors.port && inputErrorClass)}
                />
                {errors.port && (
                  <p className="text-red-500 text-xs pl-1">{errors.port.message}</p>
                )}
              </div>
            </div>

            {/* Preview URL hint */}
            {host && port && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-primary/5 border border-primary/10">
                <Wifi size={13} className="text-primary shrink-0" />
                <p className="text-xs text-primary/70 font-mono truncate">
                  {parseInt(port, 10) === 443 || parseInt(port, 10) === 8883 || parseInt(port, 10) === 8884 ? "wss" : "ws"}
                  ://{host.trim()}:{port.trim()}
                </p>
              </div>
            )}

            {/* Topic */}
            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-foreground/80">Topic</label>
              <input
                {...register("topic", { required: "Topic is required" })}
                placeholder="home/sensors"
                autoComplete="off"
                className={cn(inputClass, errors.topic && inputErrorClass)}
              />
              {errors.topic && (
                <p className="text-red-500 text-xs pl-1">{errors.topic.message}</p>
              )}
              <p className="text-xs text-muted-foreground/70 pl-1">
                Sensor values arrive on{" "}
                <code className="font-mono bg-muted px-1 rounded">&lt;topic&gt;/&lt;name&gt;/value</code>
              </p>
            </div>

            {/* Topic structure explainer */}
            <div className="bg-muted/50 rounded-2xl p-4 border border-border/40">
              <p className="text-xs font-semibold text-foreground/60 uppercase tracking-wider mb-2">Topic Structure</p>
              <pre className="text-xs text-muted-foreground font-mono leading-relaxed">{`topic/
  sensor_name/
    value     ← updates tile
    channel   ← optional`}</pre>
            </div>

            {/* Authentication */}
            <div className="flex items-center gap-3">
              <div className="flex-1 h-px bg-border/50" />
              <span className="text-xs font-semibold text-muted-foreground/60 uppercase tracking-wider">Authentication</span>
              <div className="flex-1 h-px bg-border/50" />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-foreground/80">
                Username{" "}
                <span className="text-muted-foreground font-normal text-xs">(optional)</span>
              </label>
              <input
                {...register("username")}
                placeholder="mqtt_user"
                autoComplete="username"
                className={inputClass}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-foreground/80">
                Password{" "}
                <span className="text-muted-foreground font-normal text-xs">(optional)</span>
              </label>
              <input
                {...register("password")}
                type="password"
                placeholder="••••••••"
                autoComplete="current-password"
                className={inputClass}
              />
            </div>

            {/* Error banner */}
            {errorMessage && (
              <div className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-600">
                <AlertCircle size={15} className="mt-0.5 shrink-0" />
                <p className="text-xs font-medium leading-relaxed">{errorMessage}</p>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-6 py-5 border-t border-border/50 flex gap-3">
            {status === "connected" && (
              <button
                type="button"
                onClick={onDisconnect}
                className="flex-1 px-4 py-3 rounded-xl font-semibold text-sm text-muted-foreground bg-muted hover:bg-muted/80 transition-colors"
              >
                Disconnect
              </button>
            )}
            <button
              type="submit"
              className={cn(
                "flex-[2] px-4 py-3 rounded-xl font-semibold text-sm text-white",
                "bg-primary hover:bg-primary/90 shadow-md shadow-primary/20",
                "hover:-translate-y-0.5 hover:shadow-lg",
                "active:translate-y-0 active:shadow-sm",
                "transition-all duration-200 flex items-center justify-center gap-2"
              )}
            >
              {status === "connecting" && <Loader2 size={16} className="animate-spin" />}
              {status === "connecting" ? "Connecting…" : "Connect"}
            </button>
          </div>
        </form>
      </div>
    </>
  );
}

import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Activity, Trash2, Edit2, Check, X, Radio, SlidersHorizontal } from "lucide-react";
import { type Sensor } from "@workspace/api-client-react";
import { useEditSensor, useRemoveSensor } from "@/hooks/use-sensor-queries";
import { cn } from "@/lib/utils";

interface SensorTileProps {
  sensor: Sensor;
  liveValue?: number;
  mqttConnected?: boolean;
  onSettings?: (sensor: Sensor) => void;
}

export function SensorTile({ sensor, liveValue, mqttConnected, onSettings }: SensorTileProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(sensor.displayName);
  const [didFlash, setDidFlash] = useState(false);
  const prevLiveRef = useRef<number | undefined>(undefined);
  const inputRef = useRef<HTMLInputElement>(null);

  const { mutateAsync: updateSensor, isPending: isUpdating } = useEditSensor();
  const { mutateAsync: removeSensor, isPending: isDeleting } = useRemoveSensor();

  // Sync editName when displayName changes from outside (e.g. after save)
  useEffect(() => {
    if (!isEditing) setEditName(sensor.displayName);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sensor.displayName]);

  // Flash animation when live value changes
  useEffect(() => {
    if (liveValue !== undefined && liveValue !== prevLiveRef.current) {
      prevLiveRef.current = liveValue;
      setDidFlash(true);
      const t = setTimeout(() => setDidFlash(false), 700);
      return () => clearTimeout(t);
    }
  }, [liveValue]);

  // Apply divider to scale the raw value
  const divider = sensor.divider && sensor.divider !== 0 ? sensor.divider : 1;
  const scaledLiveValue = liveValue !== undefined ? liveValue / divider : undefined;
  const scaledDbValue = sensor.value !== null && sensor.value !== undefined ? sensor.value / divider : undefined;

  const displayValue =
    scaledLiveValue !== undefined
      ? Number(scaledLiveValue).toLocaleString(undefined, { maximumFractionDigits: 1 })
      : scaledDbValue !== undefined
      ? Number(scaledDbValue).toLocaleString(undefined, { maximumFractionDigits: 1 })
      : "--";

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isEditing]);

  const handleSave = async () => {
    if (!editName.trim() || editName === sensor.displayName) {
      setIsEditing(false);
      setEditName(sensor.displayName);
      return;
    }
    try {
      await updateSensor(sensor.id, editName.trim());
      setIsEditing(false);
    } catch (e) {
      console.error("Failed to update display name", e);
      setEditName(sensor.displayName);
      setIsEditing(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") handleSave();
    if (e.key === "Escape") {
      setIsEditing(false);
      setEditName(sensor.name);
    }
  };

  const handleDelete = async () => {
    if (confirm(`Are you sure you want to remove ${sensor.name}?`)) {
      await removeSensor(sensor.id);
    }
  };

  const hasLiveData = mqttConnected && liveValue !== undefined;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.9, y: 20 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.9, y: -20 }}
      transition={{ type: "spring", damping: 25, stiffness: 200 }}
      className={cn(
        "group relative flex flex-col justify-between p-8 min-h-[220px]",
        "bg-white rounded-[2rem] border border-border/50",
        "shadow-lg shadow-black/[0.02] hover:shadow-xl hover:shadow-black/[0.04]",
        "transition-all duration-300",
        isDeleting && "opacity-50 pointer-events-none grayscale",
        didFlash && "ring-2 ring-green-300/60"
      )}
    >
      {/* Live indicator badge */}
      <AnimatePresence>
        {hasLiveData && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            className="absolute top-5 left-6 flex items-center gap-1 px-2 py-1 rounded-full bg-green-50 border border-green-200"
          >
            <Radio size={10} className="text-green-500 animate-pulse" />
            <span className="text-[10px] font-bold text-green-600 uppercase tracking-wider">Live</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top right actions (visible on hover) */}
      <div className="absolute top-6 right-6 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
        {!isEditing && (
          <>
            <button
              onClick={() => onSettings?.(sensor)}
              className="p-2 rounded-full text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
              title="Sensor settings"
            >
              <SlidersHorizontal size={16} />
            </button>
            <button
              onClick={() => setIsEditing(true)}
              className="p-2 rounded-full text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
              title="Edit name"
            >
              <Edit2 size={16} />
            </button>
          </>
        )}
        <button
          onClick={handleDelete}
          className="p-2 rounded-full text-muted-foreground hover:bg-danger/10 hover:text-danger transition-colors"
          title="Delete sensor"
        >
          <Trash2 size={16} />
        </button>
      </div>

      {/* Top Icon */}
      <div className={cn(
        "w-12 h-12 rounded-2xl flex items-center justify-center mb-6 transition-colors duration-300",
        hasLiveData ? "bg-green-100 text-green-600" : "bg-primary/10 text-primary"
      )}>
        <Activity size={24} />
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col justify-end">
        <div className="flex items-baseline gap-2 mb-2">
          <motion.span
            key={displayValue}
            initial={didFlash ? { scale: 1.1, color: "#22c55e" } : false}
            animate={{ scale: 1, color: "inherit" }}
            transition={{ duration: 0.4 }}
            className="text-5xl font-display font-bold tracking-tighter text-foreground"
          >
            {displayValue}
          </motion.span>
          {sensor.unit && (
            <span className="text-xl font-medium text-muted-foreground mb-1">
              {sensor.unit}
            </span>
          )}
        </div>

        {isEditing ? (
          <div className="flex items-center gap-2 mt-1">
            <input
              ref={inputRef}
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isUpdating}
              className="w-full bg-muted/50 border-b-2 border-primary outline-none px-1 py-1 text-lg font-medium text-foreground rounded-t-md focus:bg-muted"
            />
            <button onClick={handleSave} disabled={isUpdating} className="text-green-500 hover:text-green-600 p-1">
              <Check size={18} />
            </button>
            <button onClick={() => { setIsEditing(false); setEditName(sensor.displayName); }} disabled={isUpdating} className="text-muted-foreground hover:text-foreground p-1">
              <X size={18} />
            </button>
          </div>
        ) : (
          <h3
            className="text-lg font-medium text-muted-foreground truncate cursor-text hover:text-foreground transition-colors"
            onClick={() => setIsEditing(true)}
            title="Click to edit display name"
          >
            {sensor.displayName}
          </h3>
        )}
        <p className="text-xs text-muted-foreground/60 mt-1 uppercase tracking-wider font-semibold">
          CH: {sensor.channel}
        </p>
      </div>
    </motion.div>
  );
}

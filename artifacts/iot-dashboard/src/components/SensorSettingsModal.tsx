import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { motion, AnimatePresence } from "framer-motion";
import { X, SlidersHorizontal, Lock } from "lucide-react";
import { type Sensor } from "@workspace/api-client-react";
import { useUpdateSensorSettings } from "@/hooks/use-sensor-queries";
import { cn } from "@/lib/utils";

interface SensorSettingsModalProps {
  sensor: Sensor | null;
  onClose: () => void;
}

interface FormValues {
  displayName: string;
  unit: string;
  divider: number;
}

const inputClass =
  "w-full px-3.5 py-2.5 rounded-xl border border-border bg-muted/30 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/10 transition-all";
const inputErrorClass = "border-danger focus:border-danger focus:ring-danger/10";
const labelClass = "text-sm font-semibold text-foreground/80";

export function SensorSettingsModal({ sensor, onClose }: SensorSettingsModalProps) {
  const { mutateAsync: updateSettings, isPending } = useUpdateSensorSettings();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>();

  useEffect(() => {
    if (sensor) {
      reset({
        displayName: sensor.displayName,
        unit: sensor.unit ?? "",
        divider: sensor.divider ?? 1,
      });
    }
  }, [sensor, reset]);

  const onSubmit = async (values: FormValues) => {
    if (!sensor) return;
    try {
      await updateSettings(sensor.id, {
        displayName: values.displayName.trim(),
        unit: values.unit,
        divider: Number(values.divider),
      });
      onClose();
    } catch (e) {
      console.error("Failed to save sensor settings", e);
    }
  };

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) onClose();
  };

  return (
    <AnimatePresence>
      {sensor && (
        <motion.div
          key="sensor-settings-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/20 backdrop-blur-sm"
          onClick={handleBackdropClick}
        >
          <motion.div
            key="sensor-settings-panel"
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: "spring", damping: 28, stiffness: 280 }}
            className="w-full max-w-md bg-white rounded-[1.75rem] border border-border/50 shadow-2xl shadow-black/10 overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-7 pt-7 pb-5 border-b border-border/40">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                  <SlidersHorizontal size={17} />
                </div>
                <div>
                  <h2 className="font-display font-bold text-foreground text-lg leading-tight">
                    Sensor Settings
                  </h2>
                  <p className="text-xs text-muted-foreground font-medium font-mono">{sensor.name}</p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-2 rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit(onSubmit)} className="px-7 py-6 space-y-5">
              {/* Sensor ID — read-only */}
              <div className="space-y-1.5">
                <label className={cn(labelClass, "flex items-center gap-1.5")}>
                  Sensor ID
                  <Lock size={11} className="text-muted-foreground/50" />
                </label>
                <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-border bg-muted/50 text-sm text-muted-foreground font-mono">
                  {sensor.name}
                </div>
                <p className="text-[11px] text-muted-foreground/50">Used in MQTT topics. Cannot be changed.</p>
              </div>

              {/* Display Name */}
              <div className="space-y-1.5">
                <label className={labelClass}>Display Name</label>
                <input
                  type="text"
                  autoComplete="off"
                  {...register("displayName", { required: "Display name is required" })}
                  className={cn(inputClass, errors.displayName && inputErrorClass)}
                />
                {errors.displayName && (
                  <p className="text-xs text-danger">{errors.displayName.message}</p>
                )}
              </div>

              {/* Channel (read-only) */}
              <div className="space-y-1.5">
                <label className={cn(labelClass, "flex items-center gap-1.5")}>
                  Channel
                  <Lock size={11} className="text-muted-foreground/50" />
                </label>
                <div className="px-3.5 py-2.5 rounded-xl border border-border bg-muted/50 text-sm text-muted-foreground font-mono">
                  {sensor.channel}
                </div>
              </div>

              {/* Unit + Divider row */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className={labelClass}>Unit</label>
                  <input
                    type="text"
                    placeholder="e.g. °C, %, ppm"
                    autoComplete="off"
                    {...register("unit")}
                    className={inputClass}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className={labelClass}>Divider</label>
                  <input
                    type="number"
                    step="any"
                    placeholder="1"
                    {...register("divider", {
                      required: "Required",
                      validate: (v) => Number(v) !== 0 || "Cannot be zero",
                    })}
                    className={cn(inputClass, errors.divider && inputErrorClass)}
                  />
                  {errors.divider && (
                    <p className="text-xs text-danger">{errors.divider.message}</p>
                  )}
                </div>
              </div>

              <p className="text-xs text-muted-foreground/60 bg-muted/30 rounded-xl px-3.5 py-2.5">
                Incoming values are divided by the divider before display. Defaults to 1 (no scaling).
              </p>

              {/* Footer buttons */}
              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isPending}
                  className="flex-1 py-2.5 rounded-xl border border-border text-sm font-semibold text-muted-foreground hover:bg-muted hover:text-foreground transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="flex-1 py-2.5 rounded-xl bg-primary text-white text-sm font-semibold shadow-md shadow-primary/20 hover:shadow-lg hover:-translate-y-0.5 active:scale-95 transition-all disabled:opacity-60 disabled:pointer-events-none"
                >
                  {isPending ? "Saving…" : "Save"}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

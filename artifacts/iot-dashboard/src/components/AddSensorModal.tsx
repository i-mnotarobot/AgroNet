import React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Dialog } from "@/components/ui/dialog";
import { useAddSensor } from "@/hooks/use-sensor-queries";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

const schema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  channel: z.string().min(1, "Channel is required"),
  unit: z.string().optional(),
  divider: z
    .string()
    .optional()
    .transform((v) => (v && v.trim() !== "" ? parseFloat(v) : 1))
    .pipe(z.number().positive("Must be a positive number")),
});

type FormValues = z.infer<typeof schema>;

interface AddSensorModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const inputClass =
  "w-full px-5 py-4 rounded-2xl bg-white border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-4 focus:ring-primary/15 focus:border-primary transition-all duration-200";
const inputErrorClass = "border-danger focus:ring-danger/15 focus:border-danger";

export function AddSensorModal({ isOpen, onClose }: AddSensorModalProps) {
  const { mutateAsync: addSensor, isPending } = useAddSensor();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      channel: "",
      unit: "",
      divider: "1" as unknown as number,
    },
  });

  const onSubmit = async (data: FormValues) => {
    try {
      await addSensor({
        name: data.name,
        channel: data.channel,
        unit: data.unit && data.unit.trim() !== "" ? data.unit.trim() : undefined,
        divider: data.divider,
      });
      reset();
      onClose();
    } catch (error) {
      console.error("Failed to add sensor", error);
    }
  };

  React.useEffect(() => {
    if (!isOpen) {
      setTimeout(() => reset(), 200);
    }
  }, [isOpen, reset]);

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title="Add New Sensor"
      description="Configure a new sensor to start monitoring its data."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {/* Sensor Name */}
        <div className="space-y-2">
          <label className="text-sm font-semibold text-foreground/80 pl-1">Sensor Name</label>
          <input
            {...register("name")}
            placeholder="e.g. Living Room Temperature"
            className={cn(inputClass, errors.name && inputErrorClass)}
            autoComplete="off"
            autoFocus
          />
          {errors.name && <p className="text-danger text-sm pl-1">{errors.name.message}</p>}
        </div>

        {/* Channel */}
        <div className="space-y-2">
          <label className="text-sm font-semibold text-foreground/80 pl-1">Channel</label>
          <input
            {...register("channel")}
            placeholder="e.g. CH01"
            className={cn(inputClass, errors.channel && inputErrorClass)}
            autoComplete="off"
          />
          {errors.channel && <p className="text-danger text-sm pl-1">{errors.channel.message}</p>}
        </div>

        {/* Unit + Divider side by side */}
        <div className="flex gap-3">
          <div className="flex-1 space-y-2">
            <label className="text-sm font-semibold text-foreground/80 pl-1">Unit</label>
            <input
              {...register("unit")}
              placeholder="e.g. °C, %, ppm"
              className={cn(inputClass, errors.unit && inputErrorClass)}
              autoComplete="off"
            />
            {errors.unit && <p className="text-danger text-sm pl-1">{errors.unit.message}</p>}
          </div>

          <div className="w-32 space-y-2">
            <label className="text-sm font-semibold text-foreground/80 pl-1">Divider</label>
            <input
              {...register("divider")}
              placeholder="1"
              type="number"
              step="any"
              min="0.0001"
              className={cn(inputClass, errors.divider && inputErrorClass)}
              autoComplete="off"
            />
            {errors.divider && <p className="text-danger text-sm pl-1">{errors.divider.message}</p>}
          </div>
        </div>

        <p className="text-xs text-muted-foreground pl-1">
          Divider scales incoming raw values — e.g. raw&nbsp;245 ÷ 10 = displayed 24.5
        </p>

        <div className="pt-4 flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 px-6 py-4 rounded-2xl font-semibold text-muted-foreground bg-muted hover:bg-muted/80 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isPending}
            className={cn(
              "flex-[2] px-6 py-4 rounded-2xl font-semibold text-white",
              "bg-primary hover:bg-primary/90 shadow-lg shadow-primary/25",
              "hover:-translate-y-0.5 hover:shadow-xl hover:shadow-primary/30",
              "active:translate-y-0 active:shadow-md",
              "disabled:opacity-70 disabled:cursor-not-allowed disabled:transform-none",
              "transition-all duration-200 flex justify-center items-center gap-2"
            )}
          >
            {isPending ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Adding...
              </>
            ) : (
              "Add Sensor"
            )}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

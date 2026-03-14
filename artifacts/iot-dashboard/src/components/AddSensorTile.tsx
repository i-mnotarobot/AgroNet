import { Plus } from "lucide-react";
import { motion } from "framer-motion";

interface AddSensorTileProps {
  onClick: () => void;
}

export function AddSensorTile({ onClick }: AddSensorTileProps) {
  return (
    <motion.button
      layout
      onClick={onClick}
      className="h-full min-h-[220px] w-full group relative flex flex-col items-center justify-center p-8 rounded-[2rem] bg-muted/30 border-2 border-dashed border-border hover:bg-white hover:border-primary/50 hover:shadow-xl hover:shadow-primary/5 transition-all duration-300"
    >
      <div className="w-16 h-16 rounded-full bg-white shadow-sm flex items-center justify-center text-primary group-hover:scale-110 group-hover:bg-primary group-hover:text-white transition-all duration-300">
        <Plus className="w-8 h-8" />
      </div>
      <p className="mt-6 text-lg font-medium text-muted-foreground group-hover:text-primary transition-colors">
        Add Sensor
      </p>
    </motion.button>
  );
}

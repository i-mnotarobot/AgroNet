import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useSensors } from "@/hooks/use-sensor-queries";
import { SensorTile } from "@/components/SensorTile";
import { AddSensorTile } from "@/components/AddSensorTile";
import { AddSensorModal } from "@/components/AddSensorModal";
import { Activity, RefreshCcw } from "lucide-react";

export function Dashboard() {
  const { data: sensors, isLoading, isError, refetch } = useSensors();
  const [isModalOpen, setIsModalOpen] = useState(false);

  return (
    <div className="min-h-screen pb-20">
      {/* Header */}
      <header className="sticky top-0 z-30 glass-card">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center text-white shadow-md shadow-primary/20">
              <Activity size={22} strokeWidth={2.5} />
            </div>
            <div>
              <h1 className="text-xl font-display font-bold text-foreground">Sensors</h1>
              <p className="text-xs font-medium text-muted-foreground">Real-time IoT Dashboard</p>
            </div>
          </div>
          
          <button 
            onClick={() => refetch()}
            className="p-2.5 rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground transition-all active:scale-95"
            title="Refresh data"
          >
            <RefreshCcw size={20} className={isLoading ? "animate-spin" : ""} />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-6 mt-12">
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="bg-white/50 animate-pulse rounded-[2rem] h-[220px] w-full" />
            ))}
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="w-20 h-20 bg-danger/10 rounded-full flex items-center justify-center text-danger mb-6">
              <Activity size={32} />
            </div>
            <h2 className="text-2xl font-bold text-foreground mb-2">Connection Error</h2>
            <p className="text-muted-foreground mb-6 max-w-md">
              We couldn't connect to the sensor API. Please check your connection and try again.
            </p>
            <button 
              onClick={() => refetch()}
              className="px-6 py-3 bg-primary text-white rounded-xl font-semibold shadow-lg shadow-primary/20 hover:shadow-xl hover:-translate-y-0.5 transition-all"
            >
              Try Again
            </button>
          </div>
        ) : (
          <motion.div 
            layout 
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6"
          >
            <AnimatePresence mode="popLayout">
              {sensors?.map((sensor) => (
                <SensorTile key={sensor.id} sensor={sensor} />
              ))}
              
              <motion.div
                layout
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: "spring", damping: 25, stiffness: 200 }}
              >
                <AddSensorTile onClick={() => setIsModalOpen(true)} />
              </motion.div>
            </AnimatePresence>
          </motion.div>
        )}
      </main>

      <AddSensorModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
      />
    </div>
  );
}

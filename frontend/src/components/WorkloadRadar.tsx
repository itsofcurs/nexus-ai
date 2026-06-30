import React, { useMemo } from 'react';
import { ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, ReferenceLine } from 'recharts';
import { useTaskStore } from '../store/taskStore';

export const WorkloadRadar: React.FC = () => {
  const { tasks } = useTaskStore();

  const data = useMemo(() => {
    return tasks
      .map(task => ({
      id: task.id,
      name: task.title,
      importance: task.importance || 0,
      urgency: task.urgency || 0,
      // Color coding based on quadrant
      color: task.importance >= 7 && task.urgency >= 7 
        ? '#EF4444' // Red (Do Now)
        : task.importance >= 7 
          ? '#8B5CF6' // Purple (Schedule)
          : task.urgency >= 7
            ? '#F59E0B' // Amber (Delegate)
            : '#10B981' // Green (Eliminate/Later)
    }));
  }, [tasks]);

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-[#0F0F1A] border border-white/10 p-3 rounded-lg shadow-xl max-w-xs">
          <p className="font-semibold text-white text-sm mb-1 line-clamp-2">{data.name}</p>
          <div className="flex gap-4 text-xs text-gray-400">
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-blue-400"></span>
              Imp: {data.importance}
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-red-400"></span>
              Urg: {data.urgency}
            </span>
          </div>
        </div>
      );
    }
    return null;
  };

  if (tasks.length === 0) {
    return (
      <div className="h-full flex items-center justify-center text-gray-500 border border-dashed border-white/10 rounded-lg">
        Add some tasks to see your Workload Radar
      </div>
    );
  }

  return (
    <div className="h-64 w-full relative">
      {/* Background Quadrant Labels - z-0 */}
      <div className="absolute top-2 right-3 text-[10px] font-medium tracking-wide text-red-400/40 z-0 pointer-events-none">
        DO NOW
      </div>
      <div className="absolute top-2 left-3 text-[10px] font-medium tracking-wide text-blue-400/40 z-0 pointer-events-none">
        DELEGATE
      </div>
      <div className="absolute bottom-8 right-3 text-[10px] font-medium tracking-wide text-amber-400/40 z-0 pointer-events-none">
        SCHEDULE
      </div>
      <div className="absolute bottom-8 left-3 text-[10px] font-medium tracking-wide text-gray-500/40 z-0 pointer-events-none">
        DROP
      </div>
      
      <div className="relative z-10 w-full h-full">
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 28, right: 20, bottom: 28, left: 20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
          
          <XAxis 
            type="number" 
            dataKey="importance" 
            name="Importance" 
            domain={[0, 10]} 
            tick={{ fill: '#4B5563', fontSize: 10 }}
            axisLine={{ stroke: 'rgba(255,255,255,0.1)' }}
            tickLine={false}
          />
          <YAxis 
            type="number" 
            dataKey="urgency" 
            name="Urgency" 
            domain={[0, 10]} 
            tick={{ fill: '#4B5563', fontSize: 10 }}
            axisLine={{ stroke: 'rgba(255,255,255,0.1)' }}
            tickLine={false}
          />
          
          <Tooltip content={<CustomTooltip />} cursor={{ strokeDasharray: '3 3', stroke: 'rgba(255,255,255,0.2)' }} />
          
          {/* Quadrant Divider Lines */}
          <ReferenceLine x={5} stroke="rgba(255,255,255,0.1)" strokeDasharray="3 3" />
          <ReferenceLine y={5} stroke="rgba(255,255,255,0.1)" strokeDasharray="3 3" />

          <Scatter name="Tasks" data={data} fill="#8884d8">
            {data.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={entry.color} className="drop-shadow-[0_0_8px_rgba(255,255,255,0.5)]" />
            ))}
          </Scatter>
        </ScatterChart>
      </ResponsiveContainer>
      </div>
    </div>
  );
};

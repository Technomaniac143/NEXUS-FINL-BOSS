import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { generateEvacuationRoute, EvacuationStep } from '../services/aiService';
import { cn } from '../lib/utils';
import { AlertTriangle, Navigation, Zap, ExternalLink, ShieldAlert, Footprints, MapPin } from 'lucide-react';
import { triggerCrisis, clearAllCrises, updateInventoryCount, updateUnitStatus, addLog } from '../services/firebaseService';

interface ScenarioSimulatorProps {
  onClose?: () => void;
  activeCrisis?: any;
}

interface RoomNode {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

const CRISIS_TYPES = ['Fire', 'Smoke', 'Structural Compromise', 'Chemical Spill', 'Intrusion'];
const SEVERITIES = ['high', 'critical'];

export const ScenarioSimulator: React.FC<ScenarioSimulatorProps> = ({ onClose, activeCrisis }) => {
  const [steps, setSteps] = useState<EvacuationStep[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [escapePath, setEscapePath] = useState<{x: number, y: number}[]>([]);
  
  // Floorplan Layout Setup - Matching the reference image exact coordinates
  const layout = useMemo(() => {
    const nodes: RoomNode[] = [];
    const w = 110; // Room width
    const h = 110; // Room height
    const gapX = 15; // Horizontal gap between rooms
    const gapY = 15; // Vertical gap between rooms
    
    const startXLeft = 80;
    const startYTop = 90;
    const startYBottom = 380;
    
    // Top-Left Block (400, 401, 402, 408, 409, 410)
    nodes.push({ id: '400', x: startXLeft, y: startYTop, w, h });
    nodes.push({ id: '401', x: startXLeft + w + gapX, y: startYTop, w, h });
    nodes.push({ id: '402', x: startXLeft + (w + gapX) * 2, y: startYTop, w, h });
    nodes.push({ id: '408', x: startXLeft, y: startYTop + h + gapY, w, h });
    nodes.push({ id: '409', x: startXLeft + w + gapX, y: startYTop + h + gapY, w, h });
    nodes.push({ id: '410', x: startXLeft + (w + gapX) * 2, y: startYTop + h + gapY, w, h });

    const startXRight = 480;
    // Top-Right Block (404, 405, 406, 407, 412, 413, 414, 415)
    nodes.push({ id: '404', x: startXRight, y: startYTop, w, h });
    nodes.push({ id: '405', x: startXRight + w + gapX, y: startYTop, w, h });
    nodes.push({ id: '406', x: startXRight + (w + gapX) * 2, y: startYTop, w, h });
    nodes.push({ id: '407', x: startXRight + (w + gapX) * 3, y: startYTop, w, h });
    nodes.push({ id: '412', x: startXRight, y: startYTop + h + gapY, w, h });
    nodes.push({ id: '413', x: startXRight + w + gapX, y: startYTop + h + gapY, w, h });
    nodes.push({ id: '414', x: startXRight + (w + gapX) * 2, y: startYTop + h + gapY, w, h });
    nodes.push({ id: '415', x: startXRight + (w + gapX) * 3, y: startYTop + h + gapY, w, h });

    // Bottom-Left Block (424, 425, 426, 432, 433, 434)
    nodes.push({ id: '424', x: startXLeft, y: startYBottom, w, h });
    nodes.push({ id: '425', x: startXLeft + w + gapX, y: startYBottom, w, h });
    nodes.push({ id: '426', x: startXLeft + (w + gapX) * 2, y: startYBottom, w, h });
    nodes.push({ id: '432', x: startXLeft, y: startYBottom + h + gapY, w, h });
    nodes.push({ id: '433', x: startXLeft + w + gapX, y: startYBottom + h + gapY, w, h });
    nodes.push({ id: '434', x: startXLeft + (w + gapX) * 2, y: startYBottom + h + gapY, w, h });

    // Bottom-Right Block (428, 429, 430, 431, 436, 437, 438, 439)
    nodes.push({ id: '428', x: startXRight, y: startYBottom, w, h });
    nodes.push({ id: '429', x: startXRight + w + gapX, y: startYBottom, w, h });
    nodes.push({ id: '430', x: startXRight + (w + gapX) * 2, y: startYBottom, w, h });
    nodes.push({ id: '431', x: startXRight + (w + gapX) * 3, y: startYBottom, w, h });
    nodes.push({ id: '436', x: startXRight, y: startYBottom + h + gapY, w, h });
    nodes.push({ id: '437', x: startXRight + w + gapX, y: startYBottom + h + gapY, w, h });
    nodes.push({ id: '438', x: startXRight + (w + gapX) * 2, y: startYBottom + h + gapY, w, h });
    nodes.push({ id: '439', x: startXRight + (w + gapX) * 3, y: startYBottom + h + gapY, w, h });

    return nodes;
  }, []);

  const activeRoom = activeCrisis?.roomNumber || null;

  useEffect(() => {
    if (activeCrisis && activeRoom) {
      generateRouteForActiveCrisis(activeRoom, activeCrisis.crisisType, activeCrisis.severity);
    } else {
      setSteps([]);
      setEscapePath([]);
    }
  }, [activeCrisis, activeRoom]);

  const generateRouteForActiveCrisis = async (roomId: string, type: string, severity: string) => {
    setIsGenerating(true);
    setSteps([]);
    setEscapePath([]);

    const selectedRoom = layout.find(r => r.id === roomId);
    if (!selectedRoom) {
      setIsGenerating(false);
      return;
    }

    // Pathfinding Logic (Simplified to match visual styling)
    const roomCenterX = selectedRoom.x + selectedRoom.w / 2;
    // We want the path to start slightly above the center (like the "You Are Here" pin)
    const startY = selectedRoom.y + 40; 
    
    // Hallway Y Coordinate
    const hallwayY = 350; 
    
    // Exits are at x=20 and x=1050
    const goLeft = roomCenterX < 500;
    const exitX = goLeft ? 20 : 1050;
    
    const path: {x: number, y: number}[] = [];
    
    // 1. Start inside room
    path.push({ x: roomCenterX, y: startY });
    
    // 2. Move out of room to the right side (if top row) or just straight down to hallway
    // In the reference image, it goes right, then down, then right.
    // Let's create a dynamic angled path:
    path.push({ x: roomCenterX + 40, y: startY }); // move right inside room
    path.push({ x: roomCenterX + 40, y: hallwayY }); // drop to hallway
    path.push({ x: exitX, y: hallwayY }); // move to exit

    setEscapePath(path);

    // Call AI
    const context = `${type} reported at Floor 4, Area ${roomId}. Severity: ${severity}. System must direct guest away from Area ${roomId} and guide them to the ${goLeft ? 'West' : 'East'} Stairwell.`;
    
    try {
      const route = await generateEvacuationRoute(roomId, 4, context);
      setSteps(route || []);
    } catch (error) {
      console.error("Failed to generate route", error);
      setSteps([{ id: 1, title: 'Error', sub: 'Fallback to standard exits.' }]);
    } finally {
      setIsGenerating(false);
    }
  };

  const triggerMockEvent = async () => {
    const randomRoomIndex = Math.floor(Math.random() * layout.length);
    const selectedRoom = layout[randomRoomIndex];
    const crisisName = CRISIS_TYPES[Math.floor(Math.random() * CRISIS_TYPES.length)];
    const severity = SEVERITIES[Math.floor(Math.random() * SEVERITIES.length)];
    
    // Clear old crises first
    await clearAllCrises();
    
    // Create new one
    await triggerCrisis({
      crisisType: crisisName as any,
      floor: 4,
      roomNumber: selectedRoom.id,
      severity: severity as any,
      description: 'Automated Mock Drill Simulation.'
    });

    // Adapt Services!
    await updateInventoryCount('floor-4', 'safety', -5);
    await updateInventoryCount('floor-4', 'medical', -2);
    await updateUnitStatus('ALPHA-01', { status: 'active', sectorId: 'Floor 4' });
    await addLog({
      event: `AUTO-DISPATCH: ALPHA-01 to Sector Alpha (Floor 4)`,
      source: 'Sentinel AI Core',
      status: 'warning',
      category: 'security'
    });
  };

  return (
    <div className="flex-1 flex flex-col xl:flex-row w-full h-full bg-[#f8fafc] overflow-hidden rounded-[2.5rem] border border-slate-200">
      {/* Left Panel: Map Visualization */}
      <div className="flex-[3] bg-[#f4f6fa] flex flex-col relative overflow-hidden">
        {/* The Grid Map - Scaled to fit */}
        <div className="flex-1 flex items-center justify-center p-4 lg:p-8 relative">
          <div className="w-full h-full max-w-[1400px] bg-white rounded-[3rem] shadow-2xl border border-slate-200 overflow-hidden relative font-headline">
            <svg 
              viewBox="0 0 1100 680" 
              className="w-full h-full"
              preserveAspectRatio="xMidYMid meet"
            >
              <defs>
                <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
                  <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#e2e8f0" strokeWidth="1" />
                </pattern>
                
                {/* Marker for arrows along the path */}
                <marker id="arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="#22c55e" />
                </marker>
              </defs>

              <rect x="0" y="0" width="100%" height="100%" fill="url(#grid)" />

              {/* Title */}
              <text x="550" y="60" className="fill-[#1e293b] font-headline font-black text-3xl uppercase tracking-widest" textAnchor="middle">Wayfinding Map: Floor 4</text>

              {/* Corridors Background (Gray areas) */}
              {/* Vertical Corridor */}
              <rect x="390" y="90" width="70" height="520" fill="#e2e8f0" opacity="0.6" />
              {/* Horizontal Corridor */}
              <rect x="10" y="315" width="1080" height="70" fill="#e2e8f0" opacity="0.6" />

              <text x="550" y="360" className="fill-[#64748b] font-headline font-black text-5xl uppercase tracking-[0.5em]" textAnchor="middle">Main Corridor</text>

              {/* Rooms */}
              {layout.map((node) => {
                const isHazard = node.id === activeRoom;
                
                // Drawing the room as a rounded rect with a notch for the door
                // We'll use an SVG path to create the door notch pointing downwards
                const notchX = node.x + node.w / 2 - 10;
                const notchY = node.y + node.h;
                const isTopRow = node.y < 300;
                
                let pathD = "";
                if (isTopRow) {
                  // Door on the bottom edge
                  pathD = `M ${node.x + 16} ${node.y}
                           H ${node.x + node.w - 16} a 16 16 0 0 1 16 16
                           V ${node.y + node.h - 16} a 16 16 0 0 1 -16 16
                           H ${notchX + 20} L ${notchX + 10} ${notchY - 15} L ${notchX} ${notchY}
                           H ${node.x + 16} a 16 16 0 0 1 -16 -16
                           V ${node.y + 16} a 16 16 0 0 1 16 -16 Z`;
                } else {
                  // Door on the top edge
                  const nY = node.y;
                  pathD = `M ${node.x + 16} ${nY}
                           H ${notchX} L ${notchX + 10} ${nY + 15} L ${notchX + 20} ${nY}
                           H ${node.x + node.w - 16} a 16 16 0 0 1 16 16
                           V ${node.y + node.h - 16} a 16 16 0 0 1 -16 16
                           H ${node.x + 16} a 16 16 0 0 1 -16 -16
                           V ${node.y + 16} a 16 16 0 0 1 16 -16 Z`;
                }

                return (
                  <g key={node.id}>
                    {/* Room Shadow/Glow if Hazard */}
                    {isHazard && (
                      <motion.rect
                        x={node.x - 5} y={node.y - 5} width={node.w + 10} height={node.h + 10} rx="20"
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: [0, 0.4, 0], scale: [1, 1.1, 1] }}
                        transition={{ repeat: Infinity, duration: 1.5 }}
                        className="fill-error/20 pointer-events-none"
                      />
                    )}

                    <path
                      d={pathD}
                      fill={isHazard ? "#fee2e2" : "#f8fafc"}
                      stroke={isHazard ? "#ef4444" : "#cbd5e1"}
                      strokeWidth={isHazard ? "3" : "1.5"}
                      className="transition-all duration-700"
                    />

                    <text
                      x={node.x + node.w / 2} y={node.y + node.h / 2}
                      textAnchor="middle" dominantBaseline="central"
                      className={cn(
                        "font-headline font-black text-3xl italic",
                        isHazard ? "fill-red-700" : "fill-slate-800"
                      )}
                    >
                      {node.id}
                    </text>

                    {/* "You Are Here" Marker */}
                    {isHazard && (
                      <g transform={`translate(${node.x + node.w / 2}, ${node.y + 10})`}>
                        <text x="0" y="-15" textAnchor="middle" className="fill-emerald-600 font-bold text-[10px] uppercase tracking-widest">You Are</text>
                        <text x="0" y="-5" textAnchor="middle" className="fill-emerald-600 font-bold text-[10px] uppercase tracking-widest">Here</text>
                        <path d="M 0 0 C -8 0, -14 6, -14 14 C -14 24, 0 34, 0 34 C 0 34, 14 24, 14 14 C 14 6, 8 0, 0 0 Z" fill="#22c55e" />
                        <circle cx="0" cy="12" r="5" fill="white" />
                      </g>
                    )}
                  </g>
                );
              })}

              {/* Exits */}
              <g transform="translate(10, 310)">
                <rect x="0" y="0" width="50" height="80" rx="8" fill="#ecfdf5" stroke="#a7f3d0" strokeWidth="2" />
                <text x="25" y="-10" textAnchor="middle" className="fill-emerald-700 font-black text-xs uppercase tracking-widest">Exit</text>
                {/* Simple door icon */}
                <rect x="15" y="15" width="20" height="50" fill="#064e3b" />
                <rect x="15" y="15" width="15" height="50" fill="#f8fafc" />
              </g>

              <g transform="translate(1040, 310)">
                <rect x="0" y="0" width="50" height="80" rx="8" fill="#ecfdf5" stroke="#a7f3d0" strokeWidth="2" />
                <text x="25" y="-10" textAnchor="middle" className="fill-emerald-700 font-black text-xs uppercase tracking-widest">Exit</text>
                <rect x="15" y="15" width="20" height="50" fill="#064e3b" />
                <rect x="20" y="15" width="15" height="50" fill="#f8fafc" />
              </g>

              {/* Evacuation Path */}
              {escapePath.length > 1 && (
                <>
                  <motion.path
                    initial={{ pathLength: 0, opacity: 0 }}
                    animate={{ pathLength: 1, opacity: 1 }}
                    transition={{ duration: 1.5, ease: "easeInOut" }}
                    d={`M ${escapePath.map(p => `${p.x} ${p.y}`).join(' L ')}`}
                    fill="none"
                    stroke="#22c55e"
                    strokeWidth="8"
                    strokeLinejoin="round"
                    markerMid="url(#arrow)"
                    markerEnd="url(#arrow)"
                  />
                  {/* We need to create a path that places markers in the middle. We'll use multiple line segments to achieve mid markers easily without complex SVG tricks */}
                  {escapePath.map((p, i) => {
                    if (i === 0) return null;
                    const prev = escapePath[i-1];
                    const midX = (prev.x + p.x) / 2;
                    const midY = (prev.y + p.y) / 2;
                    return (
                      <g key={i}>
                        <path d={`M ${prev.x} ${prev.y} L ${p.x} ${p.y}`} fill="none" stroke="#22c55e" strokeWidth="6" strokeLinejoin="miter" />
                        {/* Custom Arrowhead placed at midpoint or end */}
                        {i === escapePath.length - 1 && (
                          <circle cx={p.x} cy={p.y} r="8" fill="#22c55e" />
                        )}
                        {/* We use manual triangles for arrows to look exactly like the reference */}
                        <polygon 
                          points="-6,-6 6,0 -6,6" 
                          fill="#15803d" 
                          transform={`translate(${midX}, ${midY}) rotate(${Math.atan2(p.y - prev.y, p.x - prev.x) * 180 / Math.PI})`} 
                        />
                      </g>
                    )
                  })}
                </>
              )}
            </svg>
          </div>
        </div>
      </div>

      {/* Right Panel: Controls and AI Output */}
      <div className="flex-1 min-w-[350px] max-w-[500px] bg-white shadow-[-10px_0_30px_rgba(0,0,0,0.02)] z-10 flex flex-col relative border-l border-slate-100">
        <div className="p-8 border-b border-slate-100 flex items-center justify-between bg-slate-900 text-white">
          <div>
            <h1 className="text-2xl font-headline font-black italic tracking-tighter uppercase">Unified Threat Response</h1>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Scenario Simulator Module</p>
          </div>
        </div>

        <div className="p-8 space-y-8 flex-1 overflow-y-auto custom-scrollbar">
          <div className="bg-slate-50 p-6 rounded-3xl border border-slate-200">
            <h3 className="font-headline font-black text-lg uppercase tracking-tight text-slate-900 mb-2">Master Override</h3>
            <p className="text-xs font-medium text-slate-500 leading-relaxed mb-6">
              Triggering a mock crisis will inject a random threat vector, adapting all system modules (Inventory, Security Units, AI Routing) instantly to simulate a coordinated enterprise response.
            </p>
            <button 
              onClick={triggerMockEvent}
              className={cn(
                "w-full py-5 rounded-[2rem] font-headline font-black text-lg uppercase tracking-widest flex items-center justify-center gap-3 transition-all shadow-xl shadow-red-500/20",
                "bg-[#c00000] text-white hover:bg-red-700 active:scale-95"
              )}
            >
              <AlertTriangle className="w-5 h-5 fill-white/20" /> Initialize Mock Crisis
            </button>
          </div>

          <AnimatePresence mode="wait">
            {activeCrisis && activeRoom && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                className="bg-red-50 border border-red-100 p-6 rounded-[2.5rem] space-y-4 shadow-inner"
              >
                <div className="flex items-center gap-2 text-red-600 bg-white px-4 py-2 rounded-full w-max shadow-sm border border-red-100">
                  <div className="w-2 h-2 rounded-full bg-red-600 animate-pulse" />
                  <span className="text-[10px] font-black uppercase tracking-[0.2em]">Active Threat</span>
                </div>
                <div>
                  <h3 className="font-headline font-black text-3xl uppercase tracking-tighter italic text-red-900 leading-none mb-2">{activeCrisis.crisisType}</h3>
                  <div className="flex gap-4 text-xs font-bold uppercase tracking-widest text-red-700">
                    <span className="bg-red-200/50 px-2 py-1 rounded">Zone {activeRoom}</span>
                    <span className="bg-red-200/50 px-2 py-1 rounded">{activeCrisis.severity}</span>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {isGenerating ? (
              <div className="p-12 flex flex-col items-center gap-4 text-slate-400">
                <div className="w-8 h-8 border-4 border-slate-200 border-t-emerald-500 rounded-full animate-spin" />
                <span className="text-[10px] font-black uppercase tracking-[0.2em]">Gemini Generating Route...</span>
              </div>
          ) : steps.length > 0 && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
              <div className="flex items-center gap-2 px-2">
                <Zap className="w-4 h-4 text-emerald-600 fill-emerald-600" />
                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">AI Evacuation Plan</span>
              </div>
              <div className="space-y-3">
                {steps.map((step, idx) => (
                  <motion.div 
                    key={idx}
                    initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: idx * 0.1 }}
                    className="p-6 bg-white border border-slate-100 rounded-3xl flex gap-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)] items-start"
                  >
                    <div className="w-10 h-10 bg-emerald-50 rounded-2xl flex items-center justify-center text-emerald-600 font-headline font-black italic text-lg shrink-0">
                      {idx + 1}
                    </div>
                    <div>
                      <h4 className="font-black text-slate-900 text-base uppercase tracking-tight italic leading-tight">{step.title}</h4>
                      <p className="text-xs text-slate-500 font-medium mt-1.5 leading-relaxed">{step.sub}</p>
                    </div>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
};

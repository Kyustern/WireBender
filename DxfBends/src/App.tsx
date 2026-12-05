import "./index.css";
import { DxfProvider, MachineProvider } from "./contexts/AppContext";
import { ControlPanel } from "./components/ControlPanel";
import { DxfCanvas } from "./components/DxfCanvas";
import { InstructionsPanel } from "./components/InstructionsPanel";

export function App() {
  return (
    <DxfProvider>
      <MachineProvider>
        <div className="w-screen h-screen flex flex-col bg-[#242424] text-neutral-200 overflow-hidden">
          <header className="shrink-0 border-b border-neutral-800 px-4 py-2 flex items-center justify-between">
            <h1 className="font-semibold text-sm">WireBender — DXF to bend instructions</h1>
            <span className="text-xs text-neutral-500">drag to pan · wheel to zoom · click path endpoint to set bend start</span>
          </header>
          <div className="flex-1 flex min-h-0">
            <ControlPanel />
            <DxfCanvas />
            <InstructionsPanel />
          </div>
        </div>
      </MachineProvider>
    </DxfProvider>
  );
}

export default App;

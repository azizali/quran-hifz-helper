import type { MemorizeTool } from "./memorizeTaps";

type MemorizeSwitchProps = {
  tool: MemorizeTool;
  onToolChange: (tool: MemorizeTool) => void;
  /** The list has its own buttons for show, hide and status, so there the switch only turns mistakes on. */
  layout: "pages" | "list";
};

const TOOLS: Record<MemorizeSwitchProps["layout"], [tool: MemorizeTool, label: string][]> = {
  pages: [
    ["show", "Show/hide"],
    ["status", "Status"],
    ["mistake", "Mistake"],
  ],
  list: [
    ["show", "Select"],
    ["mistake", "Mistake"],
  ],
};

/** What a tap on the words does while memorizing. */
export const MemorizeSwitch = ({ tool, onToolChange, layout }: MemorizeSwitchProps) => {
  const tools = TOOLS[layout];
  const current = tools.some(([value]) => value === tool) ? tool : "show";
  return (
    <div className="mt-1.5 flex w-full gap-0.5 rounded-lg bg-slate-100 p-0.5" role="group" aria-label="What a tap on the words does">
      {tools.map(([value, label]) => (
        <button
          key={value}
          type="button"
          onClick={() => onToolChange(value)}
          aria-pressed={current === value}
          className={`min-h-11 flex-1 rounded-md px-2 text-sm font-semibold ${
            current !== value
              ? "text-slate-600"
              : `bg-surface shadow-xs ${value === "mistake" ? "text-mistake-600" : "text-primary"}`
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
};

export default MemorizeSwitch;

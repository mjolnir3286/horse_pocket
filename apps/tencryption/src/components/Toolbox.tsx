import { useId, useState, type ReactNode } from 'react';
import { ChevronDown, Wrench } from 'lucide-react';

interface ToolboxProps {
  /** The tools in the kit. Each one is a `ToolboxTool`, so later tools can be added beside it. */
  children: ReactNode;
}

/**
 * The Toolbox: a collapsible kit of analysis tools, closed by default, on every puzzle.
 * Tools go inside as `ToolboxTool`s so new instruments for later files drop in cleanly.
 */
export function Toolbox({ children }: ToolboxProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  return (
    <div className={'toolbox' + (open ? ' is-open' : '')}>
      <button
        type="button"
        className="ghost-btn toolbox-btn"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(!open)}
      >
        <Wrench size={17} aria-hidden="true" /> Toolbox
        <ChevronDown size={16} aria-hidden="true" className="toolbox-chevron" />
      </button>
      <div id={panelId} className="toolbox-panel" hidden={!open}>
        {children}
      </div>
    </div>
  );
}

interface ToolboxToolProps {
  title: string;
  children: ReactNode;
}

/** One instrument in the Toolbox, with a small label above it. */
export function ToolboxTool({ title, children }: ToolboxToolProps) {
  return (
    <section className="toolbox-tool" aria-label={title}>
      <h3 className="toolbox-tool-title">{title}</h3>
      {children}
    </section>
  );
}

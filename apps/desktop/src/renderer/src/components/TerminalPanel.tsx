import { ChevronDown, ChevronUp, Circle, Play, TerminalSquare, Trash2 } from "lucide-react";
import { useState } from "react";

interface Props { open: boolean; onToggle: () => void; }
function splitArgs(source: string): string[] {
  const tokens: string[] = [];
  const matcher = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let match: RegExpExecArray | null;
  while ((match = matcher.exec(source)) !== null) tokens.push(match[1] ?? match[2] ?? match[3] ?? "");
  return tokens;
}
export default function TerminalPanel({ open, onToggle }: Props) {
  const [command, setCommand] = useState("pnpm --version");
  const [output, setOutput] = useState<string[]>(["MASTERGRAVITY integrated terminal", "Commands run without a shell. Allowed executables: npm, pnpm, node, git, python, pytest, npx."]);
  const [busy, setBusy] = useState(false);
  const run = async () => {
    if (!command.trim() || busy) return;
    const [executable, ...args] = splitArgs(command.trim());
    if (!executable) return;
    setBusy(true);
    setOutput(current => [...current, "", "$ " + command]);
    try {
      const result = await window.mastergravity.runTerminal(executable, args);
      setOutput(current => [...current, result.stdout, result.stderr, "Process exited with code " + result.code].filter(Boolean));
    } catch (error) {
      setOutput(current => [...current, error instanceof Error ? error.message : String(error)]);
    } finally { setBusy(false); }
  };
  return <section className={"terminal-panel " + (open ? "expanded" : "collapsed")}>
    <div className="terminal-header">
      <div className="terminal-tabs"><button className="terminal-tab active"><TerminalSquare size={13}/> Terminal <i/></button><button className="terminal-tab">Output</button><button className="terminal-tab">Problems</button></div>
      <div className="terminal-controls"><span className="terminal-status"><Circle size={8} fill="currentColor"/> Local workspace</span><button className="icon-button" onClick={() => setOutput([])} title="Clear output"><Trash2 size={14}/></button><button className="icon-button" onClick={onToggle} title={open ? "Collapse terminal" : "Expand terminal"}>{open ? <ChevronDown size={15}/> : <ChevronUp size={15}/>}</button></div>
    </div>
    {open && <div className="terminal-content">
      <div className="terminal-output">{output.map((line, index) => <pre key={index}>{line}</pre>)}</div>
      <div className="terminal-input-row"><span>›</span><input value={command} onChange={event => setCommand(event.target.value)} onKeyDown={event => event.key === "Enter" && void run()} placeholder="Enter an approved command..."/><button onClick={() => void run()} disabled={busy}><Play size={13}/>{busy ? "Running" : "Run"}</button></div>
    </div>}
  </section>;
}
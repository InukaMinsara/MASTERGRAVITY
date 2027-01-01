import Editor from "@monaco-editor/react";
import { FileCode2, Save } from "lucide-react";

interface Props { path: string | null; content: string; dirty: boolean; onChange: (value: string) => void; onSave: () => void; }
function languageFor(path: string | null): string {
  const extension = path?.split(".").pop()?.toLowerCase();
  const mapping: Record<string, string> = { ts: "typescript", tsx: "typescript", js: "javascript", jsx: "javascript", json: "json", html: "html", css: "css", scss: "scss", md: "markdown", py: "python", rs: "rust", go: "go", java: "java", cpp: "cpp", c: "c", sh: "shell", yaml: "yaml", yml: "yaml", sql: "sql", xml: "xml" };
  return extension ? mapping[extension] ?? "plaintext" : "plaintext";
}
export default function EditorPane({ path, content, dirty, onChange, onSave }: Props) {
  if (!path) return <div className="editor-empty"><div className="empty-orb"><FileCode2 size={32}/></div><h2>Ready to build something?</h2><p>Open a project file from the Explorer or ask your AI Agent to plan your next change.</p><div className="shortcut-row"><kbd>Ctrl</kbd><span>+</span><kbd>S</kbd><span>Save file</span></div></div>;
  return <section className="editor-wrap">
    <div className="editor-tab"><div className="tab-name"><FileCode2 size={14}/><span>{path.split("/").pop()}</span>{dirty && <i className="dirty-dot"/>}</div><div className="tab-actions"><span className="tab-path">{path}</span><button className="icon-button save-button" title="Save file (Ctrl+S)" onClick={onSave}><Save size={14}/><span>Save</span></button></div></div>
    <div className="monaco-wrap"><Editor height="100%" language={languageFor(path)} value={content} onChange={value => onChange(value ?? "")} theme="vs-dark" options={{
      automaticLayout: true, minimap: { enabled: true }, fontSize: 13, fontFamily: "'Cascadia Code', 'JetBrains Mono', Consolas, monospace",
      fontLigatures: true, lineNumbers: "on", scrollBeyondLastLine: false, wordWrap: "off", tabSize: 2,
      smoothScrolling: true, padding: { top: 14, bottom: 14 }, renderLineHighlight: "all",
      bracketPairColorization: { enabled: true }, guides: { indentation: true }
    }}/></div>
  </section>;
}
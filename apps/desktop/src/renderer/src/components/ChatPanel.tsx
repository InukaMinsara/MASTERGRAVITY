import { ArrowUp, Bot, Check, Copy, Loader2, MessageSquare, Sparkles, User } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export interface ChatItem { role: "user" | "assistant"; content: string; modelId?: string; providerId?: string; }
interface Props {
  messages: ChatItem[];
  thinking: string;
  busy: boolean;
  onThinkingChange: (value: string) => void;
  onSend: (text: string) => void;
}
export default function ChatPanel({ messages, thinking, busy, onThinkingChange, onSend }: Props) {
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight; }, [messages, busy]);
  const submit = () => {
    const value = input.trim();
    if (!value || busy) return;
    setInput("");
    onSend(value);
  };
  return <aside className="chat-panel">
    <div className="panel-heading">
      <div className="panel-title"><div className="mini-orbit"><Sparkles size={14}/></div><div><strong>Agent Workspace</strong><small>MASTERGRAVITY AI</small></div></div>
      <span className={"live-pill " + (busy ? "working" : "")}><i/>{busy ? "Working" : "Ready"}</span>
    </div>
    <div className="chat-context">
      <span className="context-label">CHAT & CODING MODEL</span>
      <div className="model-chip"><span className="provider-mark">GLM</span><div><b>GLM-5.3 Free</b><small>OpenRouter · Primary</small></div></div>
      <div className="thinking-select"><span>Thinking</span><select value={thinking} onChange={event => onThinkingChange(event.target.value)}>
        <option value="low">Low</option><option value="medium">Balanced</option><option value="high">High</option><option value="max">Max</option>
      </select></div>
    </div>
    <div className="chat-messages" ref={scrollRef}>
      {messages.length === 0 && <div className="chat-welcome">
        <div className="welcome-icon"><Bot size={23}/></div>
        <h3>Build with your AI team.</h3>
        <p>Ask about your codebase, plan a feature, or get help debugging a problem.</p>
        <div className="suggestion-list">
          {["Explain this project structure","Plan a new feature","Find and explain a bug"].map(item => <button key={item} onClick={() => setInput(item)}>{item}<ArrowUp size={12}/></button>)}
        </div>
      </div>}
      {messages.map((message, index) => <div className={"message " + message.role} key={index}>
        <div className="message-avatar">{message.role === "user" ? <User size={14}/> : <Bot size={14}/>}</div>
        <div className="message-body">
          <div className="message-author">{message.role === "user" ? "You" : "MASTERGRAVITY"}{message.modelId && <span>{message.modelId}</span>}</div>
          <div className="message-content">{message.content}</div>
        </div>
      </div>)}
      {busy && <div className="thinking-indicator"><Loader2 size={14} className="spin"/> <span>Thinking and preparing a response…</span></div>}
    </div>
    <div className="chat-composer">
      <textarea value={input} onChange={event => setInput(event.target.value)} onKeyDown={event => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); submit(); } }} placeholder="Ask MASTERGRAVITY anything..." rows={3}/>
      <div className="composer-footer"><span><kbd>Enter</kbd> to send · <kbd>Shift + Enter</kbd> for new line</span><button className="send-button" onClick={submit} disabled={!input.trim() || busy}><ArrowUp size={17}/></button></div>
    </div>
  </aside>;
}
import React, { useState, useRef, useEffect } from "react";
import { useI18n } from "../i18n/I18nContext";
import api from "../api";

export default function AIAssistant() {
  const { t } = useI18n();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const send = async (e) => {
    e.preventDefault();
    if (!input.trim()) return;
    const userMsg = input;
    setMessages((m) => [...m, { role: "user", text: userMsg }]);
    setInput("");
    setError("");
    setLoading(true);
    try {
      const res = await api.post("/ai/chat", { message: userMsg });
      setMessages((m) => [...m, { role: "assistant", text: res.data.response }]);
    } catch (err) {
      setError(err.response?.data?.error || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page ai-page">
      <h2>{t("nav_ai")}</h2>
      <div className="chat-window">
        {messages.map((m, i) => (
          <div key={i} className={`chat-bubble ${m.role}`}>{m.text}</div>
        ))}
        {loading && <div className="chat-bubble assistant">...</div>}
        <div ref={bottomRef} />
      </div>
      {error && <div className="alert alert-error">{error}</div>}
      <form className="chat-input-row" onSubmit={send}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={t("ai_placeholder")}
        />
        <button className="btn btn-primary" type="submit" disabled={loading}>{t("send")}</button>
      </form>
    </div>
  );
}

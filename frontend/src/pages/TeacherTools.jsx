import React, { useState } from "react";
import { useI18n } from "../i18n/I18nContext";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import LoadingOverlay from "../components/LoadingOverlay";
import api from "../api";

const TOOLS = [
  { key: "quiz", labelKey: "tool_quiz" },
  { key: "practice_questions", labelKey: "tool_practice_questions" },
  { key: "lesson_plan", labelKey: "tool_lesson_plan" },
  { key: "teaching_methods", labelKey: "tool_teaching_methods" },
];

export default function TeacherTools() {
  const { t } = useI18n();
  const { user } = useAuth();
  const { showError } = useToast();

  const grades = user.teacher_grade_group === "5-6" ? [5, 6] : [7, 8];
  const [tool, setTool] = useState("quiz");
  const [grade, setGrade] = useState(grades[0]);
  const [topic, setTopic] = useState("");
  const [result, setResult] = useState("");
  const [loading, setLoading] = useState(false);

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (loading || !topic.trim()) return;
    setLoading(true);
    setResult("");
    try {
      const res = await api.post("/ai/generate", {
        tool, subject: user.teacher_subject, grade, topic,
      });
      setResult(res.data.response);
    } catch (err) {
      showError(err.response?.data?.error || t("upload_failed"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page">
      <LoadingOverlay visible={loading} />
      <h2>{t("nav_teacher_tools")}</h2>

      <div className="filters">
        {TOOLS.map((tl) => (
          <button
            key={tl.key}
            className={`btn ${tool === tl.key ? "btn-primary" : ""}`}
            onClick={() => setTool(tl.key)}
            type="button"
          >
            {t(tl.labelKey)}
          </button>
        ))}
      </div>

      <form className="card" onSubmit={handleGenerate}>
        <div className="two-col">
          <label>{t("subject")}
            <input value={user.teacher_subject} disabled />
          </label>
          <label>{t("grade")}
            <select value={grade} onChange={(e) => setGrade(e.target.value)}>
              {grades.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </label>
        </div>
        <label>{t("topic")}
          <input required value={topic} onChange={(e) => setTopic(e.target.value)}
                 placeholder="e.g. Fractions, Photosynthesis, Present Tense..." />
        </label>
        <button className="btn btn-primary" type="submit" disabled={loading}>{t("generate")}</button>
      </form>

      {result && (
        <div className="card">
          <pre style={{ whiteSpace: "pre-wrap", fontFamily: "inherit" }}>{result}</pre>
        </div>
      )}
    </div>
  );
}

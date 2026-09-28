import React, { useEffect, useState, useCallback } from "react";
import { useI18n } from "../../i18n/I18nContext";
import { useToast } from "../../context/ToastContext";
import LoadingOverlay from "../../components/LoadingOverlay";
import PageHeader from "../../components/PageHeader";
import api from "../../api";

const EXAM_TYPES = ["practice", "past_exam", "mock"];
const EMPTY_CHOICES = [
  { label: "A", choice_text: "", is_correct: true },
  { label: "B", choice_text: "", is_correct: false },
  { label: "C", choice_text: "", is_correct: false },
  { label: "D", choice_text: "", is_correct: false },
];
const EMPTY_QUESTION = { question_text: "", explanation: "", timer_seconds: 60 };

// Builds "Past Ministry Exam Grade 8 2012" / "Model Exam Grade 6 2013" /
// "Practice Exam Grade 7" style titles automatically, matching how the
// education bureau actually names these — admins can still overwrite it.
function suggestedTitle(examType, grade, year, subjectId, subjects) {
  const typeLabel = examType === "past_exam" ? "Past Ministry Exam" : examType === "mock" ? "Model Exam" : "Practice Exam";
  const subject = subjects.find((s) => String(s.id) === String(subjectId));
  const parts = [subject ? subject.name_en : null, typeLabel, `Grade ${grade}`, year || null].filter(Boolean);
  return parts.join(" ");
}

export default function Exams() {
  const { t } = useI18n();
  const { showSuccess, showError } = useToast();
  const [exams, setExams] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [grade, setGrade] = useState("7");
  const [examForm, setExamForm] = useState({ subject_id: "", title: "", exam_type: "practice", year: "", is_free: false });
  const [titleTouched, setTitleTouched] = useState(false);
  const [selectedExam, setSelectedExam] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [qForm, setQForm] = useState(EMPTY_QUESTION);
  const [choices, setChoices] = useState(EMPTY_CHOICES);
  const [editingQuestionId, setEditingQuestionId] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Keep the title suggestion in sync with type/grade/subject/year, unless
  // the admin has started typing their own title.
  useEffect(() => {
    if (titleTouched) return;
    setExamForm((f) => ({ ...f, title: suggestedTitle(f.exam_type, grade, f.year, f.subject_id, subjects) }));
  }, [examForm.exam_type, grade, examForm.subject_id, examForm.year, subjects, titleTouched]);

  const loadSubjects = useCallback((g) => {
    api.get(`/subjects?grade=${g}`).then((res) => setSubjects(res.data));
  }, []);
  const loadExams = useCallback(() => {
    api.get("/admin/exams").then((res) => setExams(res.data));
  }, []);
  const loadQuestions = useCallback((examId) => {
    api.get(`/admin/exams/${examId}/questions`).then((res) => setQuestions(res.data));
  }, []);

  useEffect(() => { loadSubjects(grade); }, [grade, loadSubjects]);
  useEffect(() => { loadExams(); }, [loadExams]);
  useEffect(() => { if (selectedExam) loadQuestions(selectedExam.id); }, [selectedExam, loadQuestions]);

  const createExam = async (e) => {
    e.preventDefault();
    if (!examForm.subject_id || !examForm.title) {
      showError("Choose a subject and enter a title.");
      return;
    }
    setSubmitting(true);
    try {
      await api.post("/admin/exams", { ...examForm, grade });
      showSuccess("Exam created.");
      setExamForm({ subject_id: "", title: "", exam_type: "practice", year: "", is_free: false });
      setTitleTouched(false);
      loadExams();
    } catch (err) {
      showError(err.response?.data?.error || "Could not create exam.");
    } finally {
      setSubmitting(false);
    }
  };

  const deleteExam = async (id) => {
    if (!confirm("Delete this exam and all its questions?")) return;
    await api.delete(`/admin/exams/${id}`);
    showSuccess("Exam deleted.");
    if (selectedExam?.id === id) setSelectedExam(null);
    loadExams();
  };

  const startNewQuestion = () => {
    setEditingQuestionId(null);
    setQForm(EMPTY_QUESTION);
    setChoices(EMPTY_CHOICES);
  };

  const editQuestion = (q) => {
    setEditingQuestionId(q.id);
    setQForm({ question_text: q.question_text, explanation: q.explanation || "", timer_seconds: q.timer_seconds || 60 });
    setChoices(
      ["A", "B", "C", "D"].map((label) => {
        const existing = q.choices.find((c) => c.label === label);
        return existing
          ? { label, choice_text: existing.choice_text, is_correct: existing.is_correct }
          : { label, choice_text: "", is_correct: false };
      })
    );
  };

  const updateChoiceText = (label, text) => {
    setChoices(choices.map((c) => (c.label === label ? { ...c, choice_text: text } : c)));
  };
  const markCorrect = (label) => {
    setChoices(choices.map((c) => ({ ...c, is_correct: c.label === label })));
  };

  const saveQuestion = async (e) => {
    e.preventDefault();
    if (!qForm.question_text.trim()) { showError("Enter the question text."); return; }
    if (choices.some((c) => !c.choice_text.trim())) { showError("Fill in all 4 choices."); return; }

    setSubmitting(true);
    try {
      const payload = { ...qForm, choices };
      if (editingQuestionId) {
        await api.put(`/admin/exams/questions/${editingQuestionId}`, payload);
        showSuccess("Question updated.");
      } else {
        await api.post(`/admin/exams/${selectedExam.id}/questions`, payload);
        showSuccess("Question added.");
      }
      startNewQuestion();
      loadQuestions(selectedExam.id);
      loadExams();
    } catch (err) {
      showError(err.response?.data?.error || "Could not save question.");
    } finally {
      setSubmitting(false);
    }
  };

  const deleteQuestion = async (id) => {
    if (!confirm("Delete this question?")) return;
    await api.delete(`/admin/exams/questions/${id}`);
    showSuccess("Question deleted.");
    loadQuestions(selectedExam.id);
    loadExams();
  };

  // ---------- Question editor for a selected exam ----------
  if (selectedExam) {
    return (
      <div>
        <LoadingOverlay visible={submitting} />
        <PageHeader
          icon="📝"
          title={selectedExam.title}
          subtitle={`Grade ${selectedExam.grade} · ${t(selectedExam.exam_type)} · ${questions.length} question(s)`}
          accent="plum"
        />
        <button className="btn btn-small" onClick={() => setSelectedExam(null)} style={{ marginBottom: 14 }}>
          ← Back to all exams
        </button>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
          <form className="card" onSubmit={saveQuestion}>
            <h3>{editingQuestionId ? "Edit Question" : "Add Question"}</h3>
            <label>Question
              <textarea
                required
                value={qForm.question_text}
                onChange={(e) => setQForm({ ...qForm, question_text: e.target.value })}
              />
            </label>
            {choices.map((c) => (
              <label key={c.label} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <input
                  type="radio"
                  name="correct_choice"
                  checked={c.is_correct}
                  onChange={() => markCorrect(c.label)}
                  style={{ width: "auto" }}
                  title="Mark as correct answer"
                />
                <strong style={{ width: 18 }}>{c.label}</strong>
                <input
                  required
                  style={{ flex: 1 }}
                  placeholder={`Choice ${c.label}`}
                  value={c.choice_text}
                  onChange={(e) => updateChoiceText(c.label, e.target.value)}
                />
              </label>
            ))}
            <label>Explanation (shown after the student answers)
              <textarea
                value={qForm.explanation}
                onChange={(e) => setQForm({ ...qForm, explanation: e.target.value })}
              />
            </label>
            <label>Timer (seconds)
              <input
                type="number"
                min="10"
                value={qForm.timer_seconds}
                onChange={(e) => setQForm({ ...qForm, timer_seconds: parseInt(e.target.value, 10) || 60 })}
              />
            </label>
            <div style={{ display: "flex", gap: 8 }}>
              <button className="btn btn-primary" type="submit" disabled={submitting}>
                {editingQuestionId ? "Save Changes" : "Add Question"}
              </button>
              {editingQuestionId && (
                <button type="button" className="btn btn-small" onClick={startNewQuestion}>Cancel Edit</button>
              )}
            </div>
          </form>

          <div>
            <h3 style={{ marginTop: 0 }}>Questions ({questions.length})</h3>
            {questions.length === 0 ? (
              <p className="muted">No questions yet — add the first one on the left.</p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {questions.map((q, i) => (
                  <div key={q.id} className="stat-card" style={{ textAlign: "left" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                      <strong>{i + 1}. {q.question_text}</strong>
                    </div>
                    <ul style={{ margin: "8px 0", paddingLeft: 18, fontSize: "0.85rem" }}>
                      {q.choices.map((c) => (
                        <li key={c.id} style={{ color: c.is_correct ? "var(--success)" : "var(--text)" }}>
                          {c.label}. {c.choice_text} {c.is_correct && "✓"}
                        </li>
                      ))}
                    </ul>
                    <div style={{ display: "flex", gap: 8 }}>
                      <button className="btn btn-small" onClick={() => editQuestion(q)}>Edit</button>
                      <button className="btn btn-small btn-danger" onClick={() => deleteQuestion(q.id)}>Delete</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ---------- Exam list + create form ----------
  return (
    <div>
      <LoadingOverlay visible={submitting} />
      <PageHeader
        icon="📝"
        title="Exams &amp; Question Bank"
        subtitle="Create practice, past, and mock exams, then add multiple-choice questions to each."
        accent="plum"
      />

      <form className="card" onSubmit={createExam}>
        <h3>Create Exam</h3>
        <div className="two-col">
          <label>Type
            <select
              value={examForm.exam_type}
              onChange={(e) => {
                const exam_type = e.target.value;
                // Model exams and past ministry exams only exist at
                // Grade 6 (for Grades 5-6) or Grade 8 (for Grades 7-8) —
                // switch the grade to a valid one automatically so the
                // exam isn't accidentally created unreachable.
                if (exam_type !== "practice" && !["6", "8"].includes(grade)) {
                  setGrade("6");
                }
                setExamForm({ ...examForm, exam_type });
              }}
            >
              {EXAM_TYPES.map((tp) => <option key={tp} value={tp}>{t(tp)}</option>)}
            </select>
          </label>
          <label>{t("grade")}
            {examForm.exam_type === "practice" ? (
              <select value={grade} onChange={(e) => setGrade(e.target.value)}>
                <optgroup label={t("grade_group_5_6")}>
                  <option value="5">5</option>
                  <option value="6">6</option>
                </optgroup>
                <optgroup label={t("grade_group_7_8")}>
                  <option value="7">7</option>
                  <option value="8">8</option>
                </optgroup>
              </select>
            ) : (
              <select value={grade} onChange={(e) => setGrade(e.target.value)}>
                <option value="6">Grade 6 (for Grade 5–6 students)</option>
                <option value="8">Grade 8 (for Grade 7–8 students)</option>
              </select>
            )}
          </label>
        </div>
        <label>{t("subject")}
          <select value={examForm.subject_id} onChange={(e) => setExamForm({ ...examForm, subject_id: e.target.value })} required>
            <option value="">—</option>
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.name_en}</option>)}
          </select>
        </label>
        {examForm.exam_type !== "practice" && (
          <label>Year (Ethiopian calendar, e.g. 2012)
            <input
              type="number"
              min="1990"
              max="2030"
              value={examForm.year}
              onChange={(e) => setExamForm({ ...examForm, year: e.target.value })}
            />
          </label>
        )}
        <label>{t("title")}
          <input
            required
            value={examForm.title}
            onChange={(e) => { setTitleTouched(true); setExamForm({ ...examForm, title: e.target.value }); }}
          />
        </label>
        <label style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <input
            type="checkbox"
            checked={examForm.is_free}
            onChange={(e) => setExamForm({ ...examForm, is_free: e.target.checked })}
            style={{ width: "auto" }}
          />
          {t("free_for_all")}
        </label>
        <button className="btn btn-primary" type="submit" disabled={submitting}>Create Exam</button>
      </form>

      <table className="admin-table">
        <thead><tr><th>{t("title")}</th><th>{t("subject")}</th><th>{t("grade")}</th><th>Type</th><th>Year</th><th>Questions</th><th>{t("free_badge")}</th><th></th></tr></thead>
        <tbody>
          {exams.map((e) => (
            <tr key={e.id}>
              <td>
                <button className="btn btn-small" onClick={() => setSelectedExam(e)}>{e.title}</button>
              </td>
              <td>{e.subject_name_en}</td>
              <td>{e.grade}</td>
              <td>{t(e.exam_type)}</td>
              <td>{e.year || "—"}</td>
              <td>{e.question_count}</td>
              <td>{e.is_free ? "✓" : "—"}</td>
              <td><button className="btn btn-small btn-danger" onClick={() => deleteExam(e.id)}>Delete</button></td>
            </tr>
          ))}
          {exams.length === 0 && <tr><td colSpan={8}>No exams yet.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

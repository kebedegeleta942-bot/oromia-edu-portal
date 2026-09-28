import React, { useEffect, useState, useCallback, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useI18n } from "../i18n/I18nContext";
import api from "../api";
import { COLORS } from "../components/colors";

export default function ExamPlayer() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t } = useI18n();

  const [questions, setQuestions] = useState(null);
  const [attemptId, setAttemptId] = useState(null);
  const [current, setCurrent] = useState(0);
  const [feedback, setFeedback] = useState(null); // { is_correct, correct_choice_id, correct_label, explanation, picked_choice_id }
  const [tally, setTally] = useState({ correct: 0, incorrect: 0 });
  const [timeLeft, setTimeLeft] = useState(null);
  const [result, setResult] = useState(null); // final score summary once complete
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const timerRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    async function start() {
      try {
        const startRes = await api.post(`/exams/${id}/attempts`);
        const qRes = await api.get(`/exams/${id}/questions`);
        if (cancelled) return;
        setAttemptId(startRes.data.attempt_id);
        setQuestions(qRes.data);
      } catch (err) {
        if (!cancelled) setError(err.response?.data?.error || "Could not load this exam.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    start();
    return () => { cancelled = true; };
  }, [id]);

  const question = questions ? questions[current] : null;

  // Simple visual per-question countdown — cosmetic only, doesn't auto-submit.
  useEffect(() => {
    clearInterval(timerRef.current);
    if (!question || feedback) return;
    setTimeLeft(question.timer_seconds || 60);
    timerRef.current = setInterval(() => {
      setTimeLeft((prev) => (prev && prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, [question, feedback]);

  const pickChoice = async (choiceId) => {
    if (feedback) return; // already answered this question
    try {
      const res = await api.post(`/exams/attempts/${attemptId}/answer`, {
        question_id: question.id,
        choice_id: choiceId,
      });
      setFeedback({ ...res.data, picked_choice_id: choiceId });
      setTally((tv) => ({
        correct: tv.correct + (res.data.is_correct ? 1 : 0),
        incorrect: tv.incorrect + (res.data.is_correct ? 0 : 1),
      }));
    } catch (err) {
      setError(err.response?.data?.error || "Could not submit your answer.");
    }
  };

  const showAnswer = async () => {
    if (feedback) return;
    try {
      const res = await api.post(`/exams/attempts/${attemptId}/answer`, {
        question_id: question.id,
        choice_id: null,
      });
      setFeedback({ ...res.data, picked_choice_id: null });
      setTally((tv) => ({ ...tv, incorrect: tv.incorrect + 1 }));
    } catch (err) {
      setError(err.response?.data?.error || "Could not load the answer.");
    }
  };

  const next = async () => {
    if (current + 1 < questions.length) {
      setCurrent(current + 1);
      setFeedback(null);
    } else {
      try {
        const res = await api.post(`/exams/attempts/${attemptId}/complete`);
        setResult(res.data);
      } catch (err) {
        setError(err.response?.data?.error || "Could not finish the exam.");
      }
    }
  };

  if (loading) return <div className="page">...</div>;
  if (error) return <div className="page"><div className="alert alert-error">{error}</div></div>;
  if (!questions || questions.length === 0) {
    return <div className="page"><p>This exam has no questions yet.</p></div>;
  }

  if (result) {
    return (
      <div className="page" style={{ maxWidth: 480, margin: "0 auto", textAlign: "center" }}>
        <h2>Exam Complete!</h2>
        <div
          style={{
            fontSize: "2.4rem",
            fontWeight: 700,
            color: result.score >= 50 ? COLORS.green : COLORS.red,
            margin: "10px 0",
          }}
        >
          {result.score}%
        </div>
        <p>{result.correct} out of {result.total} correct</p>
        <div style={{ display: "flex", gap: 10, justifyContent: "center", marginTop: 20 }}>
          <Link className="btn btn-primary" to="/exams">Back to Exams</Link>
          <button className="btn" onClick={() => navigate(0)}>Retake</button>
        </div>
      </div>
    );
  }

  return (
    <div className="page" style={{ maxWidth: 640, margin: "0 auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
        <span className="muted">Question {current + 1} / {questions.length}</span>
        <span style={{ display: "flex", gap: 14, fontSize: "0.9rem" }}>
          <span style={{ color: COLORS.green }}>✓ {tally.correct}</span>
          <span style={{ color: COLORS.red }}>✗ {tally.incorrect}</span>
          {timeLeft !== null && <span className="muted">⏱ {timeLeft}s</span>}
        </span>
      </div>

      <div className="stat-card" style={{ textAlign: "left" }}>
        <p style={{ fontWeight: 600, fontSize: "1.05rem", marginTop: 0 }}>{question.question_text}</p>

        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {question.choices.map((c) => {
            let bg = "#f7f9f8";
            let border = "1px solid var(--border)";
            let color = "var(--text)";
            if (feedback) {
              const isCorrectChoice = c.id === feedback.correct_choice_id;
              const isPickedChoice = c.id === feedback.picked_choice_id;
              if (isCorrectChoice) { bg = "#e3f5ea"; border = `2px solid ${COLORS.green}`; color = COLORS.greenDark || COLORS.green; }
              else if (isPickedChoice && !feedback.is_correct) { bg = "#fbe6e3"; border = `2px solid ${COLORS.red}`; color = COLORS.red; }
            }
            return (
              <button
                key={c.id}
                onClick={() => pickChoice(c.id)}
                disabled={!!feedback}
                style={{
                  textAlign: "left",
                  padding: "10px 14px",
                  borderRadius: 8,
                  background: bg,
                  border,
                  color,
                  cursor: feedback ? "default" : "pointer",
                  fontSize: "0.95rem",
                }}
              >
                <strong>{c.label}.</strong> {c.choice_text}
              </button>
            );
          })}
        </div>

        {!feedback && (
          <button className="btn btn-small" style={{ marginTop: 14 }} onClick={showAnswer}>
            Show Answer
          </button>
        )}

        {feedback && (
          <div
            style={{
              marginTop: 14,
              padding: "10px 14px",
              borderRadius: 8,
              background: feedback.is_correct ? "#e3f5ea" : "#fbe6e3",
              borderLeft: `4px solid ${feedback.is_correct ? COLORS.green : COLORS.red}`,
            }}
          >
            <strong style={{ color: feedback.is_correct ? COLORS.green : COLORS.red }}>
              {feedback.is_correct ? "Correct!" : `Correct answer: ${feedback.correct_label}`}
            </strong>
            {feedback.explanation && <p style={{ margin: "6px 0 0", fontSize: "0.9rem" }}>{feedback.explanation}</p>}
          </div>
        )}

        {feedback && (
          <button className="btn btn-primary" style={{ marginTop: 14 }} onClick={next}>
            {current + 1 < questions.length ? "Next Question →" : "Finish Exam"}
          </button>
        )}
      </div>
    </div>
  );
}

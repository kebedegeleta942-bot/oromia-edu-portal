import React from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import { I18nProvider } from "./i18n/I18nContext";
import Navbar from "./components/Navbar";
import ProtectedRoute from "./components/ProtectedRoute";

import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import RegisterTeacher from "./pages/RegisterTeacher";
import StudentDashboard from "./pages/StudentDashboard";
import Materials from "./pages/Materials";
import Exams from "./pages/Exams";
import ExamPlayer from "./pages/ExamPlayer";
import Payment from "./pages/Payment";
import AIAssistant from "./pages/AIAssistant";
import AdminDashboard from "./pages/AdminDashboard";
import TeacherDashboard from "./pages/TeacherDashboard";
import TeacherResources from "./pages/TeacherResources";
import TeacherUpload from "./pages/TeacherUpload";
import TeacherTools from "./pages/TeacherTools";

export default function App() {
  return (
    <I18nProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Navbar />
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/register-teacher" element={<RegisterTeacher />} />

              <Route path="/dashboard" element={
                <ProtectedRoute role="student"><StudentDashboard /></ProtectedRoute>
              } />
              <Route path="/materials" element={
                <ProtectedRoute role="student"><Materials /></ProtectedRoute>
              } />
              <Route path="/exams" element={
                <ProtectedRoute role="student"><Exams /></ProtectedRoute>
              } />
              <Route path="/exams/:id/play" element={
                <ProtectedRoute role="student"><ExamPlayer /></ProtectedRoute>
              } />
              <Route path="/ai-assistant" element={
                <ProtectedRoute role="student"><AIAssistant /></ProtectedRoute>
              } />

              {/* Payment is shared between students and teachers — both pay
                  the same way for the same semester/year plans. */}
              <Route path="/payment" element={
                <ProtectedRoute><Payment /></ProtectedRoute>
              } />

              <Route path="/teacher" element={
                <ProtectedRoute role="teacher"><TeacherDashboard /></ProtectedRoute>
              } />
              <Route path="/teacher/resources" element={
                <ProtectedRoute role="teacher"><TeacherResources /></ProtectedRoute>
              } />
              <Route path="/teacher/upload" element={
                <ProtectedRoute role="teacher"><TeacherUpload /></ProtectedRoute>
              } />
              <Route path="/teacher/tools" element={
                <ProtectedRoute role="teacher"><TeacherTools /></ProtectedRoute>
              } />

              <Route path="/admin/*" element={
                <ProtectedRoute role="admin"><AdminDashboard /></ProtectedRoute>
              } />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </I18nProvider>
  );
}

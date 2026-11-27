# Oromia LearnSphere

### A Digital Learning Platform for Grades 5–8 in Oromia, Ethiopia

**Learn. Practice. Improve.**

Oromia LearnSphere is a digital learning platform designed to make quality educational resources more accessible to students in Oromia, Ethiopia. It provides a centralized environment where students can access digital textbooks, reference materials, practice questions, and model and Ministry examinations.

The platform aims to support independent learning through accessible educational content, interactive assessments, instant feedback, and AI-powered learning assistance.

---

## 🌍 Project Overview

Oromia LearnSphere is designed primarily for Grade 5–8 students, providing a structured and accessible digital learning experience through web and mobile devices.

The platform organizes educational resources by grade, subject, chapter, and lesson, helping students easily find relevant learning materials and practice examinations.

### Key Objectives

- **Accessible Education:** Make educational resources available anytime and anywhere.
- **Digital Learning:** Provide an organized digital environment for textbooks and reference materials.
- **Exam Preparation:** Help students prepare using model examinations, past examinations, and practice questions.
- **Interactive Learning:** Provide instant feedback to support understanding and improvement.
- **AI-Powered Assistance:** Support students with AI-assisted learning and explanations.
- **Multilingual Support:** Improve accessibility through Afaan Oromoo, Amharic, and English.

---

## ✨ Key Features

### 👨‍🎓 Student Features

- Student registration and authentication.
- Grade-based learning environment (Grades 5–8).
- Organized textbooks and reference materials.
- Subject, chapter, and lesson-based content navigation.
- Practice questions with instant feedback.
- Model and Ministry examination resources.
- Progress tracking.
- AI-powered study assistant.
- Multilingual user interface.

### 🛡️ Administration Features

- Centralized administration dashboard.
- Student account management.
- Educational content management.
- Subject, chapter, and lesson organization.
- Examination and question management.
- Subscription and payment verification.
- Platform settings management.
- Activity and audit monitoring.

### 📚 Learning Resources

The platform organizes educational content using the following hierarchy:

**Grade → Subject → Chapter → Lesson → Resource**

Resources include:
- Digital textbooks.
- Reference materials.
- Practice questions.
- Model examinations.
- Past Ministry examinations.
- Answers and explanations.

---

## 🏗️ System Architecture

Oromia LearnSphere follows a client-server architecture with a React-based frontend, a Node.js and Express backend, and a PostgreSQL database.

```mermaid
flowchart TD
    U[Users]
    U --> S[Student Interface]
    U --> A[Admin Dashboard]

    S --> F[React Frontend]
    A --> F

    F -->|REST API Requests| B[Express.js Backend]

    B --> AUTH[Authentication & Authorization]
    B --> CONTENT[Learning Content Management]
    B --> EXAM[Practice & Examination System]
    B --> SUB[Subscription Management]
    B --> AI[AI Assistant]

    AUTH --> DB[(PostgreSQL Database)]
    CONTENT --> DB
    EXAM --> DB
    SUB --> DB
    AI --> DB

    B --> STORAGE[Cloud File Storage]
    B --> SMS[SMS Notification Service]
```

---

## 🛠️ Technology Stack

| Category | Technologies |
|---|---|
| Frontend | React, TypeScript, Vite |
| Backend | Node.js, Express.js |
| Database | PostgreSQL |
| API Architecture | REST API |
| Authentication | JWT-based authentication |
| File Storage | Cloudflare R2 |
| AI Integration | Anthropic API |
| Deployment | Cloudflare Pages, Render |
| Version Control | Git and GitHub |

---

## 📂 Project Structure

The following diagram illustrates the main organization of the application.

```text
oromia-learnsphere/
│
├── frontend/                     # React frontend application
│   └── src/
│       ├── components/            # Reusable UI components
│       ├── pages/                 # Application pages
│       ├── context/               # Global application state
│       ├── hooks/                 # Custom React hooks
│       ├── services/              # API communication
│       ├── i18n/                  # Multilingual support
│       ├── assets/                # Images and static assets
│       └── styles/                # Application styles
│
├── backend/                       # Node.js and Express API
│   ├── src/
│   │   ├── middleware/            # Authentication and validation
│   │   ├── routes/                # API endpoints
│   │   ├── controllers/           # Request handling
│   │   ├── services/              # Business logic
│   │   ├── utils/                 # Helper utilities
│   │   └── db.js                  # Database connection
│   │
│   ├── scripts/                   # Administrative scripts
│   ├── uploads/                   # Local uploaded files
│   └── server.js                  # Backend entry point
│
├── database/                      # Database resources
│   ├── schema.sql                 # Database schema
│   ├── seed.sql                   # Initial database data
│   └── migrations/                # Database migrations
│
├── .gitignore
└── README.md
```


---

## 🌐 Deployment

The production environment uses cloud-based services to make the platform accessible to students and administrators.

| Component | Hosting / Service |
|---|---|
| Frontend | Cloudflare Pages |
| Backend API | Render |
| Database | PostgreSQL |
| File Storage | Cloudflare R2 |

**Live Website:** https://oromia-learnsphere.pages.dev

---

## 🔐 Security Considerations

Security and responsible data management are important aspects of the platform.

- JWT-based authentication and protected routes.
- Role-based access control for students and administrators.
- Secure password handling.
- Environment variables for sensitive credentials.
- Protected administrative operations.
- Server-side validation of incoming requests.
- Controlled access to uploaded educational resources.
- Secure handling of student information.

---

## 🎯 Target Audience

- Grade 5–8 students in Oromia.
- Students preparing for regional and Ministry examinations.
- Educational institutions and schools.
- Administrators responsible for educational content and platform management.

---

## 🚧 Future Improvements

Potential areas for further development include:

- Dedicated Android application.
- Offline access to selected learning materials.
- Expanded AI-powered personalized learning.
- Additional interactive assessment tools.
- Improved learning analytics and reporting.
- Expanded educational content and examination collections.

---

## 🤝 Contribution

Contributions, suggestions, and feedback are welcome.

If you would like to contribute:

1. Fork the repository.
2. Create a new feature branch.
3. Implement your changes.
4. Test your implementation.
5. Submit a pull request with a clear description.

For major changes, consider opening an issue first to discuss the proposed improvements.

---

## 👨‍💻 Developer

**Geleta Kebede**

Computer Science and Engineering Student  
Adama Science and Technology University (ASTU)

Interested in software engineering, full-stack development, educational technology, and building practical digital solutions.

---

## 📜 License

This project is developed as an educational technology initiative. Licensing and reuse permissions should follow the license specified in the repository.

---

<p align="center">

**Oromia LearnSphere**

*Making Learning Resources More Accessible Through Technology.*

**BARNOONNI FURTUU JIREENYAATI**

</p>

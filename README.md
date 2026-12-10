# NOVA 3.0 – AI-Powered Talent Intelligence Platform

**An AI-powered platform for resume analysis, skill intelligence, intelligent applicant filtering, job matching, and candidate evaluation.**

NOVA 3.0 is a web-based AI Talent Intelligence and Resume Classification Platform designed to improve recruitment workflows through automated resume processing, intelligent skill extraction, candidate evaluation, and applicant management.

The platform combines Artificial Intelligence (AI), Machine Learning (ML), Natural Language Processing (NLP), Google Gemini AI, and a full-stack web application to help recruiters identify relevant candidates, evaluate job compatibility, and manage recruitment activities more efficiently.

NOVA 3.0 extends the original resume classification system into a broader talent intelligence platform with recruiter dashboards, applicant inbox management, recruitment portal integration, duplicate detection, and evaluation capabilities.

---

## Table of Contents

- [Project Overview](#project-overview)
- [Key Features](#key-features)
- [Technologies Used](#technologies-used)
- [System Architecture](#system-architecture)
- [Project Structure](#project-structure)
- [Development Phases](#development-phases)
- [Installation and Setup](#installation-and-setup)
- [Running NOVA](#running-nova)
- [Recruitment Workflow](#recruitment-workflow)
- [Evaluation and Testing](#evaluation-and-testing)
- [Privacy and Responsible AI](#privacy-and-responsible-ai)
- [Limitations](#limitations)
- [Future Enhancements](#future-enhancements)
- [Repository](#repository)

---

## Project Overview

Traditional recruitment involves manually reviewing resumes, identifying candidate qualifications, comparing skills against job requirements, and managing applications from multiple sources.

NOVA 3.0 aims to simplify these activities through an integrated recruitment intelligence workflow.

The platform processes candidate resumes, extracts structured information, identifies relevant skills, evaluates candidate-job compatibility, and provides recruiters with tools to filter and manage applicants.

It also supports recruitment source integration, email-based application collection, duplicate detection, and candidate comparison.

### Main Objectives

- Automate resume processing and information extraction.
- Identify candidate skills using AI and contextual evidence.
- Classify resumes into relevant professional categories.
- Compare candidate qualifications with job descriptions.
- Provide transparent skill-based candidate evaluation.
- Support recruiter decision-making through an interactive dashboard.
- Organize applications from different recruitment sources.
- Improve recruitment workflow efficiency and consistency.

---

## Key Features

### 1. Resume Upload and Analysis
- Upload and process candidate resumes.
- Support PDF and DOCX document parsing.
- Extract structured information from unstructured resume content.
- Prepare candidate information for further analysis.

### 2. Multi-label Resume Classification
- Identify multiple relevant professional categories.
- Support classification based on resume content.
- Help organize candidates according to their professional profiles.

### 3. AI-Powered Skill Extraction
- Extract technical and professional skills from resumes.
- Integrate Google Gemini AI for AI-assisted processing.
- Provide dictionary-based skill extraction as a deterministic alternative.
- Identify supporting text and contextual evidence for extracted skills.

### 4. Candidate Information Extraction
- Extract candidate names, email addresses, and phone numbers.
- Identify employment history and relevant dates.
- Calculate total professional experience.
- Handle different date formats and employment-history patterns.

### 5. Job Description Matching
- Compare candidate skills against job requirements.
- Identify matched and missing skills.
- Calculate skill coverage.
- Present candidate-job compatibility information.

### 6. Skill Relationship Graph
- Organize relationships between extracted skills.
- Support visualization of related technical competencies.
- Assist with skill and career analysis.

### 7. Evidence-Based Candidate Scoring
- Evaluate candidate skills against job requirements.
- Use supporting resume evidence during skill evaluation.
- Provide transparent matching information.
- Help recruiters understand the basis of candidate scores.

### 8. Career Timeline Analysis
- Analyze employment history and career progression.
- Organize professional experience chronologically.
- Support experience-based candidate analysis.

### 9. Alternative Job-Role Recommendations
- Identify alternative roles based on candidate skills.
- Suggest relevant professional opportunities.
- Support career-oriented candidate analysis.

### 10. Candidate Comparison
- Compare multiple candidates against job requirements.
- Review matching and missing skills.
- Support recruiter evaluation and shortlisting.

### 11. Interview Question Generation
- Generate role-related interview questions.
- Support interview preparation based on job requirements and candidate skills.

### 12. Customizable Scoring
- Support configurable skill-weight evaluation.
- Allow recruiters to adjust evaluation criteria where supported by the scoring workflow.

### 13. Confidence Reporting
- Present skill coverage and analysis indicators.
- Help recruiters understand the available evidence and matching results.

### 14. Duplicate Resume Detection
- Identify exact duplicate resume files using file hashing.
- Help reduce duplicate candidate records and repeated processing.

### 15. Fairness, Privacy and Audit Monitoring
- Include basic audit-related and monitoring capabilities.
- Support visibility into recruitment processing activities.
- Encourage responsible handling of candidate information.

### 16. Recruiter Dashboard
- Interactive recruiter dashboard.
- Recruitment activity overview.
- Vacancy management.
- Latest applications and activity information.
- Centralized navigation for recruitment modules.

### 17. Applicant Inbox and Management
- View candidate applications.
- Associate applications with vacancies.
- Manage application statuses.
- Support recruitment stages such as received, shortlisted, interview, rejected, and hired, where configured.

### 18. AI Applicant Filtering
- Filter applicants according to vacancy requirements.
- Review candidate matching scores.
- Identify matched and missing skills.
- Review experience eligibility and recommendations.

### 19. Recruitment Portal Integration
- Manage recruitment source integration configurations.
- Support integration workflows for LinkedIn, Naukri, and Indeed.
- Support company career-page applications.
- Collect applications through email integration.
- Organize incoming applications into a unified applicant workflow.

*External recruitment portals may require authorized partner APIs or supported integration access.*

### 20. Gmail Integration and Application Synchronization
- Connect Gmail using OAuth authentication.
- Synchronize recruitment-related emails.
- Identify potential candidate applications.
- Detect duplicate applications.
- Match incoming applications with relevant vacancies.
- Track synchronization results and unmatched applications.

### 21. Company Career Page
- Provide a public career-page application workflow.
- Display available vacancies.
- Allow candidates to submit applications.
- Connect submitted applications with the recruiter-side workflow.

---

## Technologies Used

### Backend

- Python
- FastAPI
- Uvicorn
- Pydantic

### Artificial Intelligence and Machine Learning

- Google Gemini API
- Scikit-learn
- Sentence Transformers
- NLP techniques
- NLTK
- NetworkX

### Data Processing and Document Handling

- Pandas
- NumPy
- PyMuPDF
- Python-docx
- Joblib

### Frontend

- React.js
- JavaScript
- HTML5
- CSS3
- Vite
- Axios

### Database and Background Processing

- PostgreSQL
- Redis
- Celery

### Development and Version Control

- Git
- GitHub
- Visual Studio Code
- PowerShell

---

## System Architecture

NOVA 3.0 follows a frontend-backend architecture. The React frontend communicates with the FastAPI backend through REST APIs. The backend processes resumes, performs candidate analysis, manages recruitment workflows, and stores application information in PostgreSQL.

```text
                  RECRUITER
                      |
                      v
          +------------------------+
          |    React Frontend      |
          |   Recruiter Dashboard  |
          +------------------------+
                      |
                  REST APIs
                      |
                      v
          +------------------------+
          |     FastAPI Backend    |
          +------------------------+
                      |
        +-------------+-------------+
        |             |             |
        v             v             v
   Resume Parser  Skill Extractor  Applicant
                                  Management
        |             |             |
        +-------------+-------------+
                      |
                      v
          +------------------------+
          | AI and Candidate       |
          | Evaluation Services    |
          +------------------------+
                      |
        +-------------+-------------+
        |             |             |
        v             v             v
   Job Matching  Candidate Scoring  Skill Graph
        |             |             |
        +-------------+-------------+
                      |
                      v
          +------------------------+
          |     PostgreSQL         |
          |     Database           |
          +------------------------+

          Background Processing
                      |
                      v
                Redis + Celery

          External Application Sources
                      |
          +-----------+-----------+
          |           |           |
        Gmail    Career Page   Portal Sources
```

---

## Project Structure

The following structure highlights the main components and selected files of NOVA 3.0.

```text
ResumeClassifier/
│
├── backend/
│   └── app/
│       ├── main.py
│       │
│       ├── api/
│       │   ├── applicant_routes.py
│       │   ├── dashboard_routes.py
│       │   ├── gmail_routes.py
│       │   └── ...
│       │
│       ├── services/
│       │   ├── candidate_extractor.py
│       │   ├── candidate_scorer.py
│       │   ├── career_timeline.py
│       │   ├── confidence_reporter.py
│       │   ├── custom_scorer.py
│       │   ├── document_parser.py
│       │   ├── duplicate_detector.py
│       │   ├── interview_generator.py
│       │   ├── job_matcher.py
│       │   ├── multilabel_suggester.py
│       │   ├── resume_analyzer.py
│       │   ├── role_recommender.py
│       │   ├── skill_extractor.py
│       │   ├── skill_graph.py
│       │   ├── gmail_sync_service.py
│       │   └── ...
│       │
│       └── ...
│
├── frontend-react/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── App.jsx
│   │   └── ...
│   │
│   ├── package.json
│   └── ...
│
├── nova_phase6_test_dataset/
│   ├── resumes/
│   │   ├── NOVA001_Aarav_Mehta.pdf
│   │   ├── NOVA002_Diya_Raman.pdf
│   │   ├── ...
│   │   └── NOVA010_Ishita_Rao.pdf
│   │
│   ├── Job_Description_1_Python_Developer.txt
│   ├── Job_Description_2_Data_Analyst.txt
│   ├── NOVA_Phase6_Ground_Truth.xlsx
│   └── README.txt
│
├── requirements.txt
├── .gitignore
├── .env.example
└── README.md
```

*Note: This is a representative project structure, not an exhaustive listing of every file.*

---

## Development Phases

NOVA was developed through six major development phases.

| Phase | Development Area | Description |
|---|---|---|
| Phase 1 | Resume Parsing and Skill Extraction | Resume processing, candidate information extraction, and skill identification. |
| Phase 2 | Evidence-Based Matching and Scoring | Candidate-job matching and skill-based evaluation. |
| Phase 3 | Skill Graph and Career Analysis | Skill relationships and career-oriented analysis. |
| Phase 4 | Security, Database and Testing | Backend security, database integration, and testing. |
| Phase 5 | Frontend and Dashboard UX | Recruiter dashboard, applicant inbox, and filtering interface. |
| Phase 6 | Evaluation and Benchmarking | Synthetic test dataset, extraction validation, and deterministic matching evaluation. |

### Phase 1 – Resume Parsing and Skill Extraction

Implemented resume document processing, structured candidate information extraction, and skill identification.

### Phase 2 – Evidence-Based Matching and Scoring

Developed candidate-to-job matching, matched and missing skill identification, and evidence-oriented candidate evaluation.

### Phase 3 – Skill Graph and Career Analysis

Implemented skill relationship and career analysis capabilities to support deeper candidate intelligence.

### Phase 4 – Security, Database and Testing

Worked on backend security, database functionality, API validation, and testing.

### Phase 5 – Frontend and Dashboard UX

Developed the React recruiter interface, dashboard navigation, applicant inbox, vacancy management, and AI applicant filtering workflow.

### Phase 6 – Evaluation and Benchmarking

Created a synthetic resume dataset, improved candidate information and skill extraction, validated extraction results, and performed deterministic resume-to-job matching comparisons.

---

## Installation and Setup

### Prerequisites

Install the following:

- Python
- Node.js and npm
- PostgreSQL
- Redis or a compatible Redis service
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/janu63374/ResumeClassifier.git
cd ResumeClassifier
```

### 2. Create a Python Virtual Environment

```powershell
python -m venv venv
```

### 3. Activate the Environment

Windows PowerShell:

```powershell
.\venv\Scripts\Activate.ps1
```

### 4. Install Backend Dependencies

From the project root:

```powershell
pip install -r requirements.txt
```

### 5. Configure Environment Variables

Create a `.env` file in the project root and configure the required credentials and connection settings.

Example:

```env
GEMINI_API_KEY=your_gemini_api_key
DATABASE_URL=your_postgresql_connection_string
```

Use your own API key and database credentials. Configure other integration credentials as required by the backend.

**Important:** Never commit your actual `.env` file, API keys, passwords, or OAuth credentials to GitHub.

### 6. Configure PostgreSQL

Ensure PostgreSQL is installed and running.

Create and configure the project database according to the backend database configuration.

The project uses PostgreSQL for candidate, vacancy, application, and recruitment-related data.

### 7. Configure Redis

Ensure Redis or the configured compatible service is running before using background processing.

---

## Running NOVA

The backend and frontend should be started in separate terminals.

### 1. Start the Backend

From the project root:

```powershell
uvicorn backend.app.main:app --reload
```

Backend address:

```text
http://127.0.0.1:8000
```

### 2. Open API Documentation

Visit:

```text
http://127.0.0.1:8000/docs
```

### 3. Start the Frontend

Open another terminal:

```powershell
cd frontend-react
```

Install frontend dependencies:

```powershell
npm install
```

Start the Vite development server:

```powershell
npm run dev
```

The frontend is typically available at:

```text
http://localhost:5173
```

### 4. Background Processing

Start the Celery worker using the project's configured Celery application and Redis broker.

Background processing is used for supported asynchronous workflows, including email synchronization.

---

## Recruitment Workflow

The main NOVA 3.0 recruitment workflow is:

1. Recruiter creates or manages a job vacancy.
2. Candidate resumes enter through supported application sources.
3. Resume documents are parsed and candidate information is extracted.
4. Relevant skills are identified from resume content.
5. Candidate skills are compared with job requirements.
6. Skill coverage and candidate evaluation results are generated.
7. Recruiters review applicants through the Applicant Inbox and AI Applicant Filtering pages.
8. Recruiters manage application statuses and recruitment progress.
9. Duplicate detection helps identify repeated applications.
10. Dashboard information provides an overview of recruitment activity.

---

## Evaluation and Testing – Phase 6

Phase 6 focuses on validating resume extraction and candidate-job matching using a synthetic test dataset.

### Test Dataset

The dataset contains:

- 10 fictional candidate resumes in PDF format.
- 2 job descriptions:
  - Python Developer
  - Data Analyst
- Ground-truth Excel workbook.
- Dataset README documentation.

### Resume Extraction Validation

All 10 synthetic resumes were tested for:

- Phone number extraction.
- Total professional experience calculation.
- Non-empty skill extraction.

<text weight="semibold" color="success">Result: 10/10 resumes passed all three validation checks.</text>

### Candidate Matching Benchmark

A deterministic benchmark was performed using dictionary-based skill extraction and skill coverage scoring.

| Job Description | Candidates Evaluated | Top Matching Candidate | Skill Coverage |
|---|---:|---|---:|
| Python Developer | 10 | Kabir Nair | 100% |
| Data Analyst | 10 | Mira Joseph | 85.71% |

A total of 20 resume-to-job comparisons were completed.

### Skill Coverage Formula

The deterministic benchmark uses the following formula:

\[
\text{Skill Coverage} =
\frac{\text{Matched Required Skills}}
{\text{Total Required Skills}} \times 100
\]

### Testing Summary

- 10 synthetic PDF resumes processed.
- 10/10 phone number extraction checks passed.
- 10/10 experience extraction checks passed.
- 10/10 non-empty skill extraction checks passed.
- 20 deterministic resume-job comparisons completed.
- Backend service import checks succeeded.
- Frontend production build completed successfully.

**Evaluation limitations:** The Phase 6 dataset is small and synthetic. The deterministic benchmark evaluates dictionary-based skill extraction and skill coverage, not the full Gemini AI pipeline or production-scale recruitment accuracy. The results should not be interpreted as a general accuracy guarantee.

---

## Privacy and Responsible AI

NOVA 3.0 is designed as a recruitment decision-support platform. Automated candidate analysis should assist recruiters rather than replace human judgment.

Important considerations:

- Candidate information should be processed only for authorized recruitment purposes.
- API credentials and candidate documents should be protected.
- External integrations should use authorized authentication and access.
- Candidate scores should be reviewed alongside the supporting resume evidence.
- Skill coverage does not prove a candidate's actual professional proficiency.
- Fairness and audit monitoring features are basic project capabilities, not legal or regulatory certification.
- Recruiters should make final recruitment decisions through appropriate human review.

---

## Important Notes and Limitations

- Gemini-powered extraction requires a valid Google Gemini API key.
- Dictionary-based extraction provides an alternative deterministic extraction method.
- Database-backed features require correct PostgreSQL configuration.
- Background synchronization requires the appropriate Redis and Celery configuration.
- LinkedIn, Naukri, and Indeed integrations may require authorized partner APIs or supported access.
- Gmail integration requires OAuth configuration.
- Candidate scores represent matching and skill coverage, not verified professional proficiency.
- Exact duplicate detection does not necessarily identify different files containing the same or similar resume.
- The synthetic evaluation dataset is intended for development and validation, not production-scale benchmarking.
- NOVA 3.0 is an academic and development project prototype and requires further validation before production recruitment use.

---

## Future Enhancements

Potential future improvements include:

- Larger-scale testing with consented and anonymized resume datasets.
- Improved semantic matching and contextual skill recognition.
- More comprehensive multi-factor candidate scoring.
- Expanded recruitment portal integrations through authorized APIs.
- Advanced candidate comparison and recruiter analytics.
- Enhanced duplicate and near-duplicate resume detection.
- Improved fairness evaluation and audit reporting.
- Additional explainability and confidence assessment.
- Production deployment, monitoring, and scalability improvements.

---

## Repository

**Project:** NOVA 3.0 – AI-Powered Talent Intelligence Platform

**GitHub Repository:**  
https://github.com/janu63374/ResumeClassifier

**Primary Branch:** `main`

**Latest Phase 6 Commit:** `4ce08db`

---

## Conclusion

NOVA 3.0 demonstrates the integration of Artificial Intelligence, Machine Learning, Natural Language Processing, backend development, database management, and frontend technologies in recruitment automation.

By combining advanced resume analysis, multi-label classification, skill extraction, evidence-based matching, career analysis, applicant filtering, recruitment integrations, and recruiter dashboard functionality, NOVA provides a unified approach to talent intelligence and candidate management.

The completion of six development phases demonstrates the project's progression from resume classification and candidate analysis to a broader recruitment intelligence platform, including implementation, testing, evaluation, and version control.

---

**Developed with:** Python | FastAPI | React | JavaScript | PostgreSQL | Google Gemini AI | Machine Learning | NLP | Scikit-learn | Redis | Celery | Git | GitHub
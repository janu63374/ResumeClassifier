import json
import logging
import os
import re
from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv
from google import genai
from google.genai import types


logger = logging.getLogger(__name__)

PROJECT_ROOT = Path(__file__).resolve().parents[3]
load_dotenv(PROJECT_ROOT / ".env")

GEMINI_MODEL = "gemini-3.5-flash-lite"


SKILL_DICTIONARY = [
    "Python", "Java", "JavaScript", "C++", "C#", "C",
    "SQL", "PHP", "HTML", "CSS", "React", "Node.js",
    "Django", "FastAPI", "Flask", "REST API", "Spring Boot",
    "MySQL", "PostgreSQL", "MongoDB", "SQLite",
    "Machine Learning", "Deep Learning", "TensorFlow",
    "OpenCV", "NumPy", "Pandas", "Scikit-learn",
    "Linux", "Unix", "Windows", "Git", "GitHub",
    "Docker", "Jenkins", "Microsoft Office", "Excel",
    "PowerPoint", "HRIS", "Recruitment", "Payroll",
    "Employee Relations", "Performance Management",
    "MicroStation", "GeoPak", "ArcView",
    "Microsoft Access", "AutoCAD", "GPS",
    "Social Work", "Psychotherapy", "Crisis Intervention","Power BI", "Data Analysis", "Data Visualization",
    "Reporting", "NLP", "Statistics",
]


# Generic soft skills are not automatically counted as verified
# technical or professional domain skills.
GENERIC_SOFT_SKILLS = {
    "communication",
    "communication skills",
    "teamwork",
    "leadership",
    "adaptability",
    "problem solving",
    "problem-solving",
    "time management",
    "interpersonal skills",
    "critical thinking",
}


# Contexts that indicate an interest or intention rather than
# an existing candidate skill.
LEARNING_CONTEXT_PATTERNS = [
    r"\binterested in learning\b",
    r"\bwant to learn\b",
    r"\bwants to learn\b",
    r"\blooking to learn\b",
    r"\bplan(?:ning)? to learn\b",
    r"\bhope to learn\b",
    r"\bcurrently learning\b",
    r"\bcurrently studying\b",
    r"\baspiring to learn\b",
    r"\bwould like to learn\b",
    r"\bkeen to learn\b",
    r"\bbeginner interested in\b",
]


# Contexts that indicate a skill belongs to another person or group.
THIRD_PARTY_CONTEXT_PATTERNS = [
    r"\bteam\b.{0,80}\b(?:used|uses|utilized|developed|worked with)\b",
    r"\bcolleagues\b.{0,80}\b(?:used|uses|utilized|developed)\b",
    r"\bcoworkers\b.{0,80}\b(?:used|uses|utilized|developed)\b",
    r"\bother developers\b.{0,80}\b(?:used|uses|utilized)\b",
    r"\bcompany\b.{0,80}\b(?:used|uses|utilized)\b",
    r"\bclient\b.{0,80}\b(?:used|uses|utilized)\b",
    r"\bused by (?:the )?(?:team|company|client|colleagues)\b",
]


@lru_cache(maxsize=1)
def get_gemini_client():
    """Create the Gemini client once and reuse it."""

    api_key = os.getenv("GEMINI_API_KEY")

    if not api_key:
        raise RuntimeError("GEMINI_API_KEY is not configured.")

    return genai.Client(
        api_key=api_key,
        http_options=types.HttpOptions(timeout=30000)
    )


def _skill_appears_in_evidence(skill, evidence):
    """Check that the extracted skill is actually present in its evidence."""

    if not skill or not evidence:
        return False

    pattern = (
        r"(?<![A-Za-z0-9])"
        + re.escape(skill.strip())
        + r"(?![A-Za-z0-9])"
    )

    return re.search(pattern, evidence, re.IGNORECASE) is not None


def _is_valid_skill_evidence(skill, evidence):
    """Validate skill names and reject unsupported context."""

    if not isinstance(skill, str) or not isinstance(evidence, str):
        return False

    skill = skill.strip()
    evidence = evidence.strip()

    if not skill or not evidence:
        return False

    if len(skill) > 60 or len(evidence) > 1000:
        return False

    if "\n" in skill or "\r" in skill:
        return False

    if skill.casefold() in GENERIC_SOFT_SKILLS:
        return False

    if not _skill_appears_in_evidence(skill, evidence):
        return False

    for pattern in LEARNING_CONTEXT_PATTERNS:
        if re.search(pattern, evidence, re.IGNORECASE):
            return False

    for pattern in THIRD_PARTY_CONTEXT_PATTERNS:
        if re.search(pattern, evidence, re.IGNORECASE):
            return False

    return True


def _clean_resume_text(text):
    """Remove URLs and normalize whitespace."""

    text = re.sub(
        r"https?://\S+|www\.\S+|github\.com/\S+|linkedin\.com/\S+",
        " ",
        text,
        flags=re.IGNORECASE
    )

    return text



def extract_skills_with_dictionary(text):
    """Extract skills and prefer evidence from practical work."""

    if not isinstance(text, str) or not text.strip():
        return []

    text = _clean_resume_text(text)

    best_evidence = {}

    action_patterns = [
        r"\bdeveloped\b", r"\bimplemented\b", r"\bbuilt\b",
        r"\bdesigned\b", r"\bcreated\b", r"\bused\b",
        r"\bworked with\b", r"\bexperience with\b",
        r"\bmanaged\b", r"\banalyzed\b", r"\bdeployed\b",
        r"\btrained\b", r"\bengineered\b", r"\bmaintained\b",
        r"\bintegrated\b", r"\bautomated\b"
    ]

    practical_context_patterns = [
        r"\bwork experience\b", r"\bemployment\b",
        r"\bprofessional experience\b", r"\bproject\b",
        r"\bresponsibilities\b", r"\bachievements\b"
    ]

    weak_context_patterns = [
        r"^\s*(technical\s+)?skills?\s*[:\-]",
        r"^\s*(programming languages|tools|technologies)\s*[:\-]",
        r"^\s*(proficient in|familiar with|knowledge of)\b"
    ]

    def evidence_score(evidence):
        score = 0

        for pattern in action_patterns:
            if re.search(pattern, evidence, re.IGNORECASE):
                score += 3

        for pattern in practical_context_patterns:
            if re.search(pattern, evidence, re.IGNORECASE):
                score += 2

        for pattern in weak_context_patterns:
            if re.search(pattern, evidence, re.IGNORECASE):
                score -= 3

        if len(evidence.split()) <= 5:
            score -= 1

        return score

    for skill in sorted(SKILL_DICTIONARY, key=len, reverse=True):

        if skill == "C":
            pattern = re.compile(
                r"(?<![A-Za-z0-9+#/])C(?![A-Za-z0-9+#/])",
                re.IGNORECASE
            )
        elif skill in {"C++", "C#"}:
            pattern = re.compile(
                r"(?<![A-Za-z0-9+#])"
                + re.escape(skill)
                + r"(?![A-Za-z0-9+#])",
                re.IGNORECASE
            )
        else:
            pattern = re.compile(
                r"(?<![A-Za-z0-9])"
                + re.escape(skill)
                + r"(?![A-Za-z0-9])",
                re.IGNORECASE
            )

        for match in pattern.finditer(text):
            start = text.rfind("\n", 0, match.start()) + 1
            end = text.find("\n", match.end())

            if end == -1:
                end = len(text)

            evidence = text[start:end].strip()

            if not _is_valid_skill_evidence(skill, evidence):
                continue

            key = skill.casefold()
            score = evidence_score(evidence)

            if (
                key not in best_evidence
                or score > best_evidence[key]["score"]
            ):
                best_evidence[key] = {
                    "skill": skill,
                    "evidence": evidence,
                    "confidence": "explicit_match",
                    "score": score
                }

    extracted_skills = []

    for item in best_evidence.values():
        extracted_skills.append({
            "skill": item["skill"],
            "evidence": item["evidence"],
            "confidence": item["confidence"]
        })

    extracted_skills.sort(
        key=lambda item: item["skill"].lower()
    )

    return extracted_skills


def extract_skills_with_gemini(text):
    """Extract skills using Gemini with evidence validation."""

    if not isinstance(text, str) or not text.strip():
        return []

    prompt = f"""
You are a professional resume skill extraction system.

Extract technical skills and relevant professional domain skills
that the candidate explicitly claims or demonstrates.

IMPORTANT RULES:

1. Extract programming languages, frameworks, libraries,
   databases, platforms, tools and relevant domain-specific skills.

2. A skill must be attributed to the candidate.

3. Exclude skills mentioned only as learning interests,
   future goals, planned training or subjects the candidate
   wants to learn.

4. Exclude skills used only by a team, colleague, company
   or another person when the candidate's own ability
   is not established.

5. Exclude generic soft skills such as communication,
   teamwork and leadership.

6. Do not infer skills from job titles, degrees or company names.

7. Do not invent skills.

8. Each evidence excerpt must be copied exactly from the input
   and must contain the skill being extracted.

9. Avoid duplicate skills.

10. If no valid skills are found, return an empty list.

Return valid JSON only in this format:

[
  {{
    "skill": "Python",
    "evidence": "Developed applications using Python"
  }}
]

TEXT TO ANALYZE:
{text}
"""

    client = get_gemini_client()

    response = client.models.generate_content(
        model=GEMINI_MODEL,
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json"
        )
    )

    if not response.text:
        raise ValueError("Gemini returned an empty response.")

    result = json.loads(response.text)

    if isinstance(result, dict):
        result = result.get("skills", [])

    if not isinstance(result, list):
        raise ValueError("Unexpected Gemini response format.")

    extracted_skills = []
    seen_skills = set()

    for item in result:

        if not isinstance(item, dict):
            continue

        skill = item.get("skill")
        evidence = item.get("evidence")

        if not isinstance(skill, str) or not isinstance(evidence, str):
            continue

        skill = skill.strip()
        evidence = evidence.strip()

        if not skill or not evidence:
            continue

        # Evidence must appear in the original input.
        if evidence.casefold() not in text.casefold():
            continue

        # The evidence must also support the actual skill.
        if not _is_valid_skill_evidence(skill, evidence):
            continue

        key = skill.casefold()

        if key in seen_skills:
            continue

        seen_skills.add(key)

        extracted_skills.append({
            "skill": skill,
            "evidence": evidence,
            "confidence": "ai_extracted"
        })

    extracted_skills.sort(
        key=lambda item: item["skill"].lower()
    )

    return extracted_skills


def extract_skills(text):
    """
    Main skill extraction function.

    Gemini is used first.
    Dictionary extraction is used if Gemini fails.
    """

    if not isinstance(text, str) or not text.strip():
        return []

    try:
        return extract_skills_with_gemini(text)

    except Exception as error:
        logger.warning(
            "Gemini skill extraction failed. "
            "Using dictionary fallback. Reason: %s",
            error
        )

        return extract_skills_with_dictionary(text)

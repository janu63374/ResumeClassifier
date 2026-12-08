import re

from backend.app.services.skill_extractor import (
    extract_skills,
    extract_skills_with_dictionary
)


# Map common skill names and variations to one standard name.
SKILL_ALIASES = {
    "js": "javascript",
    "javascript": "javascript",
    "react.js": "react",
    "reactjs": "react",
    "react": "react",
    "nodejs": "node.js",
    "node.js": "node.js",
    "postgres": "postgresql",
    "postgresql": "postgresql",
    "rest api": "rest api",
    "rest apis": "rest api",
    "amazon web services": "aws",
    "aws": "aws",
    "scikit learn": "scikit-learn",
    "sklearn": "scikit-learn",
    "scikit-learn": "scikit-learn",
    "powerbi": "power bi",
    "power bi": "power bi",
    "mongodb": "mongodb",
    "mongo db": "mongodb",
}


def canonicalize_skill(skill):
    """Convert common skill variations to a standard name."""

    cleaned = re.sub(r"\s+", " ", skill.strip().lower())
    return SKILL_ALIASES.get(cleaned, cleaned)


def normalize_skills(skills):
    """Normalize skill names while preserving available evidence."""

    normalized = {}

    for item in skills:

        if isinstance(item, dict):
            skill = item.get("skill", "")
            evidence = item.get("evidence", "")
            confidence = item.get("confidence", "unavailable")

        elif isinstance(item, str):
            skill = item
            evidence = ""
            confidence = "unavailable"

        else:
            continue

        if not isinstance(skill, str) or not skill.strip():
            continue

        key = canonicalize_skill(skill)

        if key not in normalized:
            normalized[key] = {
                "skill": key,
                "evidence": evidence if isinstance(evidence, str) else "",
                "confidence": confidence
            }

    return normalized


def match_resume_to_job(resume_text, job_description):
    """Compare resume skills with job requirements."""

    if not resume_text or not job_description:
        raise ValueError("Resume text and job description are required.")

    resume_skills = normalize_skills(extract_skills(resume_text))
    job_skills = normalize_skills(
        extract_skills_with_dictionary(job_description)
    )

    if not job_skills:
        return {
            "match_score": 0,
            "total_job_skills": 0,
            "matched_skill_count": 0,
            "matching_skills": [],
            "missing_skills": [],
            "skill_coverage": {
                "matched": 0,
                "missing": 0,
                "total": 0,
                "percentage": 0
            },
            "message": "No recognized skills found in the job description."
        }

    matching_names = sorted(set(resume_skills) & set(job_skills))
    missing_names = sorted(set(job_skills) - set(resume_skills))

    matching_skills = [
        {
            "skill": resume_skills[name]["skill"],
            "resume_evidence": resume_skills[name]["evidence"],
            "evidence_confidence": resume_skills[name]["confidence"]
        }
        for name in matching_names
    ]

    matched_count = len(matching_names)
    missing_count = len(missing_names)
    total_count = len(job_skills)

    match_score = round(
        matched_count / total_count * 100,
        2
    )

    return {
        "match_score": match_score,
        "total_job_skills": total_count,
        "matched_skill_count": matched_count,
        "matching_skills": matching_skills,
        "missing_skills": [
            job_skills[name]["skill"] for name in missing_names
        ],
        "skill_coverage": {
            "matched": matched_count,
            "missing": missing_count,
            "total": total_count,
            "percentage": match_score
        },
        "message": "Resume and job description comparison completed."
    }

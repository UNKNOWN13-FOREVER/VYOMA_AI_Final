import json
import re
from typing import Any, Dict, List, Optional

from app.core.config import SUPPORTED_LANGUAGES
from app.services.ai_service import AIProviderError, ai_service
from app.services.prompts import build_practice_generation_prompt


def _strip_json_fences(raw: str) -> str:
    cleaned = raw.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    return cleaned.strip()


async def generate_practice_questions(
    topic_name: str,
    difficulty: str,
    language: str,
    question_type: str,
    num_questions: int,
    subject_name: Optional[str] = None,
    model_id: Optional[str] = None,
) -> List[Dict[str, Any]]:
    prompt = build_practice_generation_prompt(
        topic_name=topic_name,
        difficulty=difficulty,
        language=language,
        question_type=question_type,
        num_questions=num_questions,
        subject_name=subject_name,
    )
    result = await ai_service.complete(
        system_prompt=(
            "You are VYOMA AI's assessment generator. "
            "Output strictly valid JSON matching the requested schema."
        ),
        history=[],
        user_message=prompt,
        model=model_id,
        temperature=0.35,
        max_tokens=2400,
    )
    raw_content = _strip_json_fences(result["content"])
    try:
        parsed = json.loads(raw_content)
    except json.JSONDecodeError as exc:
        match = re.search(r"\{[\s\S]*\}", raw_content)
        if not match:
            raise AIProviderError(
                "AI returned practice questions in an unreadable format. Please try again."
            ) from exc
        try:
            parsed = json.loads(match.group(0))
        except json.JSONDecodeError as exc2:
            raise AIProviderError(
                "AI returned malformed practice JSON. Please try again."
            ) from exc2

    questions = parsed.get("questions")
    if not isinstance(questions, list) or not questions:
        raise AIProviderError("AI did not return any practice questions.")

    normalized: List[Dict[str, Any]] = []
    for idx, q in enumerate(questions[:num_questions], start=1):
        q_type = str(q.get("question_type") or "short_answer").lower()
        if q_type not in {"mcq", "numerical", "short_answer"}:
            q_type = "short_answer"
        options = q.get("options") if q_type == "mcq" else None
        if q_type == "mcq" and (not isinstance(options, list) or len(options) < 2):
            q_type = "short_answer"
            options = None
        normalized.append(
            {
                "question_index": idx,
                "question_type": q_type,
                "question_text": str(q.get("question_text") or "").strip(),
                "options_json": [str(opt) for opt in options] if options else None,
                "correct_answer": str(q.get("correct_answer") or "").strip(),
                "explanation": str(q.get("explanation") or "").strip(),
            }
        )
    return normalized


def _normalize_text(value: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[^\w.\-+/% ]", "", value.lower())).strip()


async def evaluate_answer(
    question_type: str,
    question_text: str,
    correct_answer: str,
    explanation: str,
    user_answer: str,
    language: str,
    model_id: Optional[str] = None,
) -> Dict[str, Any]:
    """Evaluate MCQ, numerical, or short-answer responses with clear educational feedback."""
    cleaned_user = user_answer.strip()
    cleaned_correct = correct_answer.strip()

    if question_type == "mcq":
        is_correct = _normalize_text(cleaned_user) == _normalize_text(cleaned_correct)
        feedback = (
            "Correct! " + explanation
            if is_correct
            else f"Not quite. The correct answer is '{cleaned_correct}'. {explanation}"
        )
        return {
            "is_correct": is_correct,
            "score": 1.0 if is_correct else 0.0,
            "feedback": feedback,
        }

    if question_type == "numerical":
        user_nums = re.findall(r"[-+]?\d*\.?\d+", cleaned_user)
        corr_nums = re.findall(r"[-+]?\d*\.?\d+", cleaned_correct)
        if user_nums and corr_nums:
            try:
                u_val = float(user_nums[0])
                c_val = float(corr_nums[0])
                tolerance = max(1e-3, abs(c_val) * 0.02)
                is_correct = abs(u_val - c_val) <= tolerance
                feedback = (
                    f"Correct ({cleaned_correct})! {explanation}"
                    if is_correct
                    else f"Your numerical value ({u_val}) differs from the expected value ({cleaned_correct}). {explanation}"
                )
                return {
                    "is_correct": is_correct,
                    "score": 1.0 if is_correct else 0.0,
                    "feedback": feedback,
                }
            except ValueError:
                pass

    # Short answer: try AI semantic grading when configured, with deterministic fallback
    lang_info = SUPPORTED_LANGUAGES.get(language, SUPPORTED_LANGUAGES["en"])
    try:
        grade_resp = await ai_service.complete(
            system_prompt=(
                f"You are grading a student's short answer in {lang_info['name']}. "
                "Respond ONLY with JSON: {\"is_correct\": bool, \"score\": float_0_to_1, \"feedback\": \"concise encouraging explanation in " + lang_info["name"] + "\"}."
            ),
            history=[],
            user_message=(
                f"Question: {question_text}\n"
                f"Reference Answer: {cleaned_correct}\n"
                f"Student Answer: {cleaned_user}"
            ),
            model=model_id,
            temperature=0.1,
            max_tokens=300,
        )
        parsed = json.loads(_strip_json_fences(grade_resp["content"]))
        score = float(parsed.get("score", 0.0))
        score = max(0.0, min(1.0, score))
        is_correct = bool(parsed.get("is_correct", score >= 0.6))
        feedback = str(parsed.get("feedback") or explanation)
        return {"is_correct": is_correct, "score": score, "feedback": feedback}
    except Exception:
        user_tokens = set(_normalize_text(cleaned_user).split())
        corr_tokens = set(_normalize_text(cleaned_correct).split())
        overlap = (
            len(user_tokens & corr_tokens) / max(1, len(corr_tokens))
            if corr_tokens
            else 0.0
        )
        is_correct = overlap >= 0.55 or _normalize_text(cleaned_correct) in _normalize_text(cleaned_user)
        feedback = (
            f"Good explanation! {explanation}"
            if is_correct
            else f"Expected key points: {cleaned_correct}. {explanation}"
        )
        return {
            "is_correct": is_correct,
            "score": round(overlap, 2) if not is_correct else 1.0,
            "feedback": feedback,
        }

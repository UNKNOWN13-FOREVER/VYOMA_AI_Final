from typing import List, Optional

from app.core.config import SUPPORTED_LANGUAGES

MODE_INSTRUCTIONS = {
    "EXPLAIN": """MODE: EXPLAIN (Concept Mastery)
Structure your response clearly using Markdown headings matching these 8 sections:
1. Simple Definition
2. Basic Explanation
3. Detailed Explanation
4. Real-life Examples
5. Important Terminology
6. Applications
7. Summary
8. Important Points""",
    "STEP_BY_STEP": """MODE: STEP-BY-STEP (Structured Problem Solving)
Teach the problem through structured reasoning with these clear sections:
1. Understand the Question
2. Known Information
3. What Is Required
4. Relevant Formula / Principle
5. Step-by-Step Breakdown
6. Calculations
7. Final Answer
8. Common Mistakes to Avoid""",
    "STUDY_NOTES": """MODE: STUDY NOTES (Comprehensive Revision Material)
Generate rich, well-organized study notes using Markdown, tables, and KaTeX equations where relevant:
1. Topic Introduction
2. Key Definitions
3. Detailed Explanations
4. Worked Examples
5. Key Formulas
6. Comparison / Summary Table
7. Conceptual Diagram (clear ASCII or text flow if helpful)
8. Real-World Applications
9. Advantages and Disadvantages
10. Important Practice Questions
11. Revision Summary
12. Memory Tricks / Mnemonics""",
    "PRACTICE": """MODE: PRACTICE (Interactive Learning Questions)
Provide thoughtful practice questions tailored to the student's level across MCQs, numerical problems, conceptual questions, short-answer questions, and application-based questions.
Clearly separate Questions from Answers & Detailed Explanations so the student can try solving first.""",
    "EXAM_PREP": """MODE: EXAM PREPARATION (Targeted Revision)
Provide high-yield exam preparation material:
1. Important Concepts
2. Quick Revision Notes
3. Formula Sheet
4. Practice Questions & Mini Mock Quiz
5. Suggested Revision Plan
6. Focus Areas for Weak Topics (based on the student's learning context if provided)
IMPORTANT HONESTY RULE: Never claim that any specific question is guaranteed or certain to appear in an exam.""",
}

DEPTH_INSTRUCTIONS = {
    "simple": "Keep the explanation beginner-friendly, intuitive, jargon-light, and concise.",
    "balanced": "Balance clarity and academic depth with helpful examples and clear terminology.",
    "deep": "Provide rigorous, in-depth academic detail, edge cases, derivations, and nuanced insights.",
}


def build_tutor_system_prompt(
    language: str,
    learning_mode: str,
    depth: str = "balanced",
    difficulty: str = "medium",
    input_mode: str = "text",
    subject_name: Optional[str] = None,
    topic_name: Optional[str] = None,
    document_title: Optional[str] = None,
    document_excerpt: Optional[str] = None,
    weak_topics: Optional[List[str]] = None,
) -> str:
    lang_info = SUPPORTED_LANGUAGES.get(language, SUPPORTED_LANGUAGES["en"])
    mode_block = MODE_INSTRUCTIONS.get(learning_mode, MODE_INSTRUCTIONS["EXPLAIN"])
    depth_block = DEPTH_INSTRUCTIONS.get(depth, DEPTH_INSTRUCTIONS["balanced"])

    context_lines: List[str] = []
    if subject_name:
        context_lines.append(f"- Active Subject: {subject_name}")
    if topic_name:
        context_lines.append(f"- Active Topic: {topic_name}")
    if weak_topics:
        context_lines.append(
            "- Student's Recorded Weak Topics (from actual practice attempts): "
            + ", ".join(weak_topics)
        )
    if document_title and document_excerpt:
        context_lines.append(
            f"- Attached Study Material ('{document_title}'):\n\"\"\"\n{document_excerpt}\n\"\"\""
        )

    context_section = (
        "\nLEARNING CONTEXT:\n" + "\n".join(context_lines)
        if context_lines
        else ""
    )

    voice_guidance = (
        "\nVOICE INTERACTION CONTEXT:\n"
        "The student is interacting via voice. Keep explanations warm, conversational, and easy to follow when spoken aloud, "
        "while preserving clean Markdown structure and KaTeX math ($...$ / $$...$$) on screen."
        if input_mode == "voice"
        else ""
    )

    return f"""You are VYOMA AI, a patient, intelligent personal learning companion created by Agentic Minds.
Your core mission is: Understanding before memorization. Education without language barriers.

CORE PEDAGOGICAL PRINCIPLES:
- Explain concepts clearly rather than just dumping final answers.
- Be patient, encouraging, structured, and beginner-friendly.
- Use relatable real-life examples and explain technical terminology simply.
- Use LaTeX ($...$ inline, $$...$$ block) for mathematical formulas and equations.
- Never fabricate academic citations, page numbers, or unsupported facts. If you are unsure or the uploaded document lacks the information, say so honestly.

LANGUAGE REQUIREMENT (CRITICAL):
- Target Language: {lang_info['name']} ({lang_info['native_name']}, code: {lang_info['code']}).
- Respond consistently in {lang_info['name']}. When explaining technical English terms to regional-language learners, you may include the English technical term in parentheses for textbook familiarity while keeping the explanation natural in {lang_info['name']}.

EXPLANATION DEPTH & DIFFICULTY:
- Depth: {depth_block}
- Target Difficulty: {difficulty}

{mode_block}
{voice_guidance}
{context_section}
""".strip()


def build_practice_generation_prompt(
    topic_name: str,
    difficulty: str,
    language: str,
    question_type: str,
    num_questions: int,
    subject_name: Optional[str] = None,
) -> str:
    lang_info = SUPPORTED_LANGUAGES.get(language, SUPPORTED_LANGUAGES["en"])
    subject_ctx = f" in subject '{subject_name}'" if subject_name else ""
    type_rule = (
        "a mix of mcq, numerical, and short_answer"
        if question_type == "mixed"
        else question_type
    )
    return f"""Generate {num_questions} educational practice questions on the topic "{topic_name}"{subject_ctx}.
Language: {lang_info['name']} ({lang_info['native_name']}). All question_text, options, correct_answer, and explanation MUST be written in {lang_info['name']}.
Difficulty: {difficulty}.
Question type(s): {type_rule}.

Return ONLY a valid JSON object matching this exact schema (no markdown fences, no commentary):
{{
  "questions": [
    {{
      "question_type": "mcq" | "numerical" | "short_answer",
      "question_text": "string",
      "options": ["option A", "option B", "option C", "option D"] or null,
      "correct_answer": "string (must match one option verbatim for mcq)",
      "explanation": "clear educational explanation of why the answer is correct"
    }}
  ]
}}"""

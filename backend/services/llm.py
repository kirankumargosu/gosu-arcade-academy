import os, json, httpx
from typing import Any

GROQ_API_KEY = os.environ.get("GROQ_API_KEY", "")
GROQ_URL     = "https://api.groq.com/openai/v1/chat/completions"
# MODEL        = "llama-3.3-70b-versatile"
MODEL        = "openai/gpt-oss-120b"

async def call_llm(system: str, user: str, max_tokens: int = 1024) -> str:
    if not GROQ_API_KEY:
        raise ValueError("GROQ_API_KEY is not set")
    headers = {
        "Authorization": f"Bearer {GROQ_API_KEY}",
        "Content-Type":  "application/json",
    }
    payload = {
        "model":       MODEL,
        "max_tokens":  max_tokens,
        "temperature": 0.7,
        "messages": [
            {"role": "system", "content": system},
            {"role": "user",   "content": user},
        ],
    }
    print("*************************************************")
    print(f"Calling LLM with payload: {json.dumps(payload)}")
    print("*************************************************")
    async with httpx.AsyncClient(timeout=60.0) as client:
        resp = await client.post(GROQ_URL, headers=headers, json=payload)
        resp.raise_for_status()
        return resp.json()["choices"][0]["message"]["content"]

async def call_llm_json(system: str, user: str, max_tokens: int = 1024) -> Any:
    raw = await call_llm(system, user, max_tokens)
    cleaned = raw.strip()
    if cleaned.startswith("```"):
        lines = [l for l in cleaned.split("\n") if not l.strip().startswith("```")]
        cleaned = "\n".join(lines).strip()
    return json.loads(cleaned)

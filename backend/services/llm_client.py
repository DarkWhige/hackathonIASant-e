import os
import time
from typing import Literal, Type, TypeVar
from dotenv import load_dotenv
from google import genai
from google.genai import errors, types
from pydantic import BaseModel

load_dotenv()

T = TypeVar("T", bound=BaseModel)

client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])

MODEL_FALLBACKS: dict[str, list[str]] = {
    "crise": ["gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-2.5-flash-lite", "gemini-2.5-flash"],
    "profil": ["gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-2.5-flash-lite", "gemini-2.5-flash"],
    "formation_match": ["gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-2.5-flash-lite", "gemini-2.5-flash"],
    "formation_batch": ["gemini-3.8-flash", "gemini-2.5-flash", "gemini-2.5-pro"],
}


def call_gemini_structured(
    task: Literal["crise", "profil", "formation_match", "formation_batch"],
    system_prompt: str,
    payload: BaseModel,
    response_model: Type[T],
    temperature: float = 0.1,
    thinking_level: str = "minimal",
) -> T:
    """Appelle Gemini avec bascule automatique et journal d'erreurs complet."""
    errors_log: list[str] = []

    for model_id in MODEL_FALLBACKS[task]:
        for attempt in range(2):
            try:
                response = client.models.generate_content(
                    model=model_id,
                    contents=payload.model_dump_json(),
                    config=types.GenerateContentConfig(
                        system_instruction=system_prompt,
                        temperature=temperature,
                        response_mime_type="application/json",
                        response_schema=response_model,
                    ),
                )
                if not response.text:
                    raise RuntimeError(f"Réponse vide de {model_id}")
                return response_model.model_validate_json(response.text)

            except errors.APIError as exc:
                errors_log.append(f"{model_id} (essai {attempt + 1}): {exc.code} {exc.message}")
                if exc.code in (429, 500, 503):
                    time.sleep(0.8 * (attempt + 1))
                    continue
                if exc.code == 404:
                    break
                raise

    raise RuntimeError(
        f"Tous les modèles Gemini ont échoué pour '{task}' -> " + " | ".join(errors_log)
    )


def list_available_models() -> list[str]:
    """Retourne les modèles réellement accessibles avec votre clé API."""
    return [
        m.name
        for m in client.models.list()
        if m.supported_actions and "generateContent" in m.supported_actions
    ]
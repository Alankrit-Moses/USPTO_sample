import asyncio
import ollama
from typing import AsyncIterator, List, Dict

Message = Dict[str, str]

MODEL_NAME = "qwen3:4b"   # change if you pulled something else

async def stream_generate(prompt: str, history: List[Message]) -> AsyncIterator[str]:
    """
    Streams tokens from a local Ollama model.
    history: [{"role":"user"/"assistant", "content":"..."}, ...]
    """
    # Ollama supports chat format directly
    msgs = history + [{"role": "user", "content": prompt}]
    stream = ollama.chat(model=MODEL_NAME, messages=msgs, stream=True)

    for chunk in stream:
        # Non-async iterator, so let event loop breathe
        await asyncio.sleep(0)
        piece = chunk.get("message", {}).get("content")
        if piece:
            yield piece
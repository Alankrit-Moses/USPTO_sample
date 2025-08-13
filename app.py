from sanic import Sanic, response
from sanic.response import json, file
from sanic.views import HTTPMethodView
from sanic.log import logger
from pathlib import Path
import asyncio
import uuid
import json, asyncio, re

from utils.llm import stream_generate  # Your generator yielding tokens

THINK_OPEN, THINK_CLOSE = "<think>", "</think>"
BASE_DIR = Path(__file__).parent
app = Sanic("USPTO")

@app.get("/")
async def index(request):
    return await response.file_stream(str(BASE_DIR/"templates"/"index.html"))

@app.get("/static/<path:path>")
async def serve_static(request, path):
    return await file(str(BASE_DIR/"static"/path))

class ChatAPI(HTTPMethodView):
    async def post(self, request):
        data = request.json or {}
        prompt = data.get("message", "")
        convo = data.get("history", [])  # [{"role":"user","content":"..."}, ...]
        # Here you would call your model synchronously
        full_text = "You said: " + prompt  # placeholder
        return json({"reply": full_text})

app.add_route(ChatAPI.as_view(), "/api/chat")

@app.websocket("/ws/chat")
async def chat_ws(request, ws):
    payload = json.loads(await ws.recv())
    prompt  = payload.get("message", "")
    history = payload.get("history", [])

    state = "pre"        # pre -> think -> answer
    tag_buf = ""         # collects chars to detect tags

    async for tok in stream_generate(prompt, history):  # tok = chunk from model
        for ch in tok:
            tag_buf += ch

            if state == "pre":
                if tag_buf.endswith(THINK_OPEN):
                    state = "think"
                    tag_buf = ""        # drop the tag itself
                    await ws.send('{"type":"start_think"}')
                # we ignore any pre-think text (or treat it as answer if you want)

            elif state == "think":
                if tag_buf.endswith(THINK_CLOSE):
                    # flush everything except the tag
                    think_text = tag_buf[:-len(THINK_CLOSE)]
                    if think_text:
                        await ws.send(json.dumps({"type":"think", "data": think_text}))
                    tag_buf = ""
                    state = "answer"
                    await ws.send('{"type":"start_answer"}')
                else:
                    # stream immediately
                    await ws.send(json.dumps({"type":"think", "data": ch}))
                    tag_buf = ""  # we already sent this char

            else:  # answer
                # stream answer directly
                await ws.send(json.dumps({"type":"answer", "data": ch}))
                tag_buf = ""

    await ws.send("__END__")

# ---------- Run ----------
if __name__ == "__main__":
    app.run(host="127.0.0.1", port=8000, dev=True, auto_reload=True)
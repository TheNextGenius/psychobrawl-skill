# Kokoro narration and dialogue

PsychoBrawl defaults to Kokoro-82M for spoken narration and dialogue. Use a provided voice recording or another model when the user requests one. For a silent film, skip the voice stage.

## Local setup

- Use an existing Kokoro v1.0 ONNX installation, or install the runtime in an isolated Python environment with `python -m pip install kokoro-onnx==0.6.1`.
- Save `kokoro-v1.0.int8.onnx` and its matching `voices-v1.0.bin` from the upstream release. Provide local paths to the script. [Kokoro ONNX model files](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0)
- The underlying voice model is Kokoro-82M by Hexgrad. [Kokoro-82M model card](https://huggingface.co/hexgrad/Kokoro-82M)

## Cast and render

Save a script as `dialogue.json`. If a line omits its speaker, it uses the narrator, whose default English voice is `am_michael`. Assign each speaking character a different Kokoro voice. For a different supported language, set `language` and choose matching voices.

```json
{
  "language": "en-us",
  "cast": {
    "narrator": "am_michael",
    "June": "af_heart",
    "Mae": "af_sarah"
  },
  "lines": [
    {"text": "The bell carried all the way into the hallway."},
    {"speaker": "Mae", "text": "What do you need?"},
    {"speaker": "June", "text": "A second.", "speed": 0.95}
  ]
}
```

From the skill directory, run:

```sh
python3 scripts/render_kokoro.py dialogue.json voice-takes \
  --model /path/to/kokoro-v1.0.int8.onnx --voices /path/to/voices-v1.0.bin
```

The output contains one mono PCM WAV per line and `voice.json` with the speaker, voice, text, and actual duration. Listen for pronunciation and character contrast before locking the edit. Use the measured durations to place the lines on the timeline, then schedule pauses and split long captions against the recorded speech.

"""Run both suites with disposable local data, including on Windows."""
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory
import sys, os, shutil

root = Path(__file__).resolve().parent
if not shutil.which("node"):
    sys.exit("Install Node.js 24 first.")
env = os.environ.copy()
for name in ("DATABASE_URL", "DEMO_TOKEN", "GEMINI_API_KEY", "GEMINI_MODEL",
             "GOOGLE_API_KEY", "GOOGLE_GENAI_USE_VERTEXAI", "CHANNEL_GEMINI",
             "PRIVATE_SIMULATOR", "GMAIL_ACCESS_TOKEN", "TWILIO_AUTH_TOKEN", "VOICE_URL"):
    env.pop(name, None)
with TemporaryDirectory() as temp:
    env["TEST_DATABASE_URL"] = "sqlite:///" + (Path(temp) / "sandbox.db").as_posix()
    run([sys.executable, "-m", "pytest", "-q"], cwd=root/"api", env=env, check=True)
    run(["node", "tests.mjs"], cwd=root/"live", env=env, check=True)
    run(["node", "--test", "test.mjs"], cwd=root/"site", env=env, check=True)
print("Both offline suites passed.")

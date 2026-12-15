"""Hand-written sentences for the English 80% goal, as an Anki text import (Basic note type)."""

import sys

from pipeline import criativas

sys.stdout.buffer.write(criativas.txt().encode("utf-8"))
sys.stdout.buffer.flush()

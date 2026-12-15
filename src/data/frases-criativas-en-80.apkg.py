"""Hand-written sentences for the English 80% goal, as an Anki deck that reads them aloud."""

import sys

from pipeline import criativas

sys.stdout.buffer.write(criativas.apkg_bytes())
sys.stdout.buffer.flush()

"""Operate only the modal Windows file picker owned by the isolated test instance."""
from pathlib import Path
import sys
import time
from pywinauto import Desktop

pid, destination = int(sys.argv[1]), Path(sys.argv[2]).resolve()
if not destination.is_relative_to(Path("scratch").resolve()) or destination.suffix != ".mid":
    raise ValueError("Isolated path required")
picker = Desktop(backend="win32").window(process=pid, class_name="#32770", visible_only=True)
picker.wait("ready", timeout=12)
# Let the common dialog initialize. Use the sole visible filename edit control.
time.sleep(.4)
edits = [c for c in picker.descendants(class_name="Edit") if c.is_visible()]
if len(edits) != 1:
    raise RuntimeError([(c.class_name(), c.control_id(), c.parent().control_id()) for c in edits])
field = edits[0]
field.set_edit_text(str(destination))
time.sleep(.2)
picker.child_window(control_id=1, class_name="Button").click()
picker.wait_not("visible", timeout=6)

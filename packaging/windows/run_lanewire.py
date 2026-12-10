import sys
from lanewire.__main__ import main
sys.exit(main(sys.argv[1:] or ["gui"]))

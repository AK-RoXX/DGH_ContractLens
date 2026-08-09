import os
import sys

# Ensure the backend package root (parent of api/) is importable
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from main import app

# Vercel calls `app` as the ASGI application
handler = app

"""Opens the Lanewire window. Windows uses the built-in Edge WebView2; Linux uses Qt WebEngine or GTK WebKit."""
from pathlib import Path

def main(home=None, debug=False, start=""):
    import webview
    from .api import Api
    api = Api(Path(home) if home else None)
    page = (Path(__file__).parent / "web" / "index.html").resolve()
    webview.create_window("Lanewire", page.as_uri() + ("#" + start if start else ""), js_api=api, width=1100, height=720, min_size=(820, 560),
                          background_color="#0B1015" if api.st.get("theme", "dark") == "dark" else "#F6F8FA")
    webview.start(debug=debug, private_mode=True)

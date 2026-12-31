"""Root convenience entry point for running SK KeyCode standalone from sk-keycode-python/."""

import importlib.util
import os
import sys

ROOT_DIR = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.join(ROOT_DIR, "backend")
BACKEND_APP_DIR = os.path.join(BACKEND_DIR, "app")
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

try:
    from dotenv import load_dotenv

    for candidate in (
        os.path.join(BACKEND_DIR, ".env"),
        os.path.join(ROOT_DIR, ".env"),
    ):
        if os.path.isfile(candidate):
            load_dotenv(candidate, override=False)
except ImportError:
    pass


def _load_backend_create_app():
    pkg_name = "sk_keycode_backend"
    if pkg_name not in sys.modules:
        spec = importlib.util.spec_from_file_location(
            pkg_name,
            os.path.join(BACKEND_APP_DIR, "__init__.py"),
            submodule_search_locations=[BACKEND_APP_DIR],
        )
        assert spec is not None and spec.loader is not None
        module = importlib.util.module_from_spec(spec)
        sys.modules[pkg_name] = module
        spec.loader.exec_module(module)
    return sys.modules[pkg_name].create_app


create_app = _load_backend_create_app()
application = create_app()
app = application

if __name__ == "__main__":
    host = os.environ.get("HOST", "127.0.0.1")
    port = int(os.environ.get("PORT", "5000"))
    debug = os.environ.get("FLASK_ENV", "development").lower() != "production"
    application.run(host=host, port=port, debug=debug)

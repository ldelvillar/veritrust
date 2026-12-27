"""The API app that the route tests share."""

from types import ModuleType

from starlette.datastructures import State

import app.main as server_module


def fresh_server_module() -> ModuleType:
    """Return ``app.main`` with its app as just imported, since importing it again makes FastAPI rebuild every route."""
    server_module.app.state = State()
    server_module.app.dependency_overrides.clear()
    server_module.app.openapi_schema = None
    return server_module

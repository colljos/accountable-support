from datetime import datetime, timezone

import pytest
from fastapi.testclient import TestClient

from backend.main import create_app
from backend.seed import seed_database


@pytest.fixture
def client(tmp_path):
    app = create_app(tmp_path / "test.db")
    seed_database(app.state.engine, now=datetime(2026, 6, 1, 12, 0, tzinfo=timezone.utc))
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def app_engine(client):
    return client.app.state.engine

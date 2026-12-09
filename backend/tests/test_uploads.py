import httpx
import pytest

from app.api import uploads
from app.core.config import settings

URL = "/api/v1/admin/uploads"
BLOB_URL = "https://abc.public.blob.vercel-storage.com/uploads/x-123.png"

PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 64
JPEG = b"\xff\xd8\xff\xe0" + b"\x00" * 64
WEBP = b"RIFF\x24\x00\x00\x00WEBPVP8 " + b"\x00" * 64
SVG = b'<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'


@pytest.fixture
def blob(monkeypatch):
    """Token set and the Blob HTTP call replaced; `calls` records each request."""
    calls = []

    def fake_put(url, **kwargs):
        calls.append({"url": url, **kwargs})
        return httpx.Response(200, json={"url": BLOB_URL}, request=httpx.Request("PUT", url))

    monkeypatch.setattr(settings, "BLOB_READ_WRITE_TOKEN", "test-token")
    monkeypatch.setattr(uploads.httpx, "put", fake_put)
    return calls


def post(client, data, name="a.png", content_type="image/png"):
    return client.post(URL, files={"file": (name, data, content_type)})


@pytest.mark.parametrize(
    ("data", "name", "content_type"),
    [(PNG, "a.png", "image/png"), (JPEG, "a.jpg", "image/jpeg"), (WEBP, "a.webp", "image/webp")],
)
def test_valid_image_returns_blob_url(admin_client, blob, data, name, content_type):
    res = post(admin_client, data, name, content_type)

    assert res.status_code == 200
    assert res.json() == {"url": BLOB_URL}
    assert blob[0]["headers"]["Authorization"] == "Bearer test-token"
    assert blob[0]["headers"]["x-content-type"] == content_type
    assert blob[0]["content"] == data


def test_two_megabyte_png_is_accepted(admin_client, blob):
    assert post(admin_client, PNG + b"\x00" * (2 * 1024 * 1024)).status_code == 200


def test_four_megabyte_file_is_413(admin_client, blob):
    res = post(admin_client, PNG + b"\x00" * (4 * 1024 * 1024))

    assert res.status_code == 413
    assert res.json()["code"] == "file_too_large"
    assert blob == []


def test_svg_is_415(admin_client, blob):
    for content_type in ("image/svg+xml", "image/png"):
        res = post(admin_client, SVG, "a.svg", content_type)
        assert res.status_code == 415
    assert blob == []


def test_text_renamed_to_png_is_415(admin_client, blob):
    res = post(admin_client, b"just some text, not an image", "a.png", "image/png")

    assert res.status_code == 415
    assert res.json()["code"] == "unsupported_media_type"


def test_header_must_match_the_real_type(admin_client, blob):
    assert post(admin_client, JPEG, "a.png", "image/png").status_code == 415


def test_non_admin_is_401(client, blob):
    assert post(client, PNG).status_code == 401
    assert blob == []


def test_blob_failure_is_502(admin_client, monkeypatch):
    def failing_put(url, **kwargs):
        return httpx.Response(500, request=httpx.Request("PUT", url))

    monkeypatch.setattr(settings, "BLOB_READ_WRITE_TOKEN", "test-token")
    monkeypatch.setattr(uploads.httpx, "put", failing_put)

    res = post(admin_client, PNG)
    assert res.status_code == 502
    assert res.json()["code"] == "upload_failed"


def test_missing_token_is_503(admin_client, monkeypatch):
    monkeypatch.setattr(settings, "BLOB_READ_WRITE_TOKEN", "")

    assert post(admin_client, PNG).status_code == 503

"""Galaxy dataset monitoring and download."""

from __future__ import annotations

import logging

import httpx
from django.conf import settings

log = logging.getLogger(__name__)


def download_galaxy_dataset(dataset_id: str, history_id: str = "") -> tuple[bytes, str, str]:
    """Download a dataset from Galaxy API. Returns (bytes, filename, extension)."""
    base = settings.GALAXY_URL.rstrip("/")
    api_key = settings.GALAXY_API_KEY

    ext = ""
    try:
        meta_url = f"{base}/api/datasets/{dataset_id}?key={api_key}"
        with httpx.Client(timeout=30, follow_redirects=True) as client:
            meta_resp = client.get(meta_url)
            if meta_resp.status_code == 200:
                ext = meta_resp.json().get("file_ext", "")
    except Exception:
        pass

    url = f"{base}/api/datasets/{dataset_id}/display?key={api_key}"
    with httpx.Client(timeout=120, follow_redirects=True) as client:
        resp = client.get(url)
        resp.raise_for_status()

    content_disp = resp.headers.get("content-disposition", "")
    filename = "download"
    if "filename=" in content_disp:
        filename = content_disp.split("filename=")[-1].strip('" ')

    if not ext and "." in filename:
        ext = filename.rsplit(".", 1)[-1].lower()

    return resp.content, filename, ext

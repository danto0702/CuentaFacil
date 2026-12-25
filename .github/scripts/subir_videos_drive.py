#!/usr/bin/env python3
"""Upload rendered videos (videos/<project>/renders/*.mp4) to the
"Plan de difusión" Drive folder, one subfolder per project.

Usage: subir_videos_drive.py [--dry-run] FILE.mp4 [FILE.mp4 ...]

Env: GDRIVE_CLIENT_ID, GDRIVE_CLIENT_SECRET, GDRIVE_REFRESH_TOKEN (OAuth of
the Drive owner, scope drive) and DRIVE_ROOT_ID (the "Plan de difusión"
folder). Each video is stored as "video.mp4" in its subfolder ("video-horizontal.mp4" for renders/*-horizontal.mp4); if one already
exists it gets a new revision, unless the content is identical (md5).
The project thumbnail (portada/miniatura.png) and the post text (publicacion.md, as
the Google Doc "Texto de la publicación") go along with the video when they
are not in the subfolder yet; existing ones are never overwritten.
"""

import hashlib
import json
import os
import re
import sys
from pathlib import Path

FOLDER_MIME = "application/vnd.google-apps.folder"
DOC_MIME = "application/vnd.google-apps.document"
APP_KEY = "pascalia_project"
VIDEO_NAME = "video.mp4"
HORIZONTAL_NAME = "video-horizontal.mp4"  # renders/*-horizontal.mp4 (16:9 para YouTube)


def drive_name(path):
    return HORIZONTAL_NAME if path.endswith("-horizontal.mp4") else VIDEO_NAME
MAP_FILE = Path(__file__).resolve().parent.parent / "drive-subcarpetas.json"
PATH_RE = re.compile(r"^videos/([^/]+)/renders/[^/]+\.mp4$")


def project_of(path):
    m = PATH_RE.match(path)
    return m.group(1) if m else None


def md5(path):
    h = hashlib.md5()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def q(value):
    return value.replace("\\", "\\\\").replace("'", "\\'")


def plan(paths):
    """Group the given paths by (project, Drive name); keep the newest file of each, so a project's vertical video and
    its horizontal version (renders/*-horizontal.mp4) both go up."""
    by_project = {}
    for p in paths:
        proj = project_of(p)
        if not proj:
            print(f"Ignorado (no es videos/<proyecto>/renders/*.mp4): {p}")
            continue
        if not os.path.isfile(p):
            print(f"Ignorado (no existe en esta versión): {p}")
            continue
        key = (proj, drive_name(p))
        prev = by_project.get(key)
        if prev is None or os.path.getmtime(p) >= os.path.getmtime(prev):
            by_project[key] = p
    return by_project


def drive_service():
    from google.oauth2.credentials import Credentials
    from googleapiclient.discovery import build

    creds = Credentials(
        token=None,
        refresh_token=os.environ["GDRIVE_REFRESH_TOKEN"],
        client_id=os.environ["GDRIVE_CLIENT_ID"],
        client_secret=os.environ["GDRIVE_CLIENT_SECRET"],
        token_uri="https://oauth2.googleapis.com/token",
        scopes=["https://www.googleapis.com/auth/drive"],
    )
    return build("drive", "v3", credentials=creds, cache_discovery=False)


def list_children(svc, parent, extra=""):
    query = f"'{parent}' in parents and trashed = false{extra}"
    items, token = [], None
    while True:
        res = svc.files().list(
            q=query,
            fields="nextPageToken, files(id, name, mimeType, md5Checksum)",
            pageToken=token,
            pageSize=200,
        ).execute()
        items += res.get("files", [])
        token = res.get("nextPageToken")
        if not token:
            return items


def find_or_create_path(svc, root, path, project):
    """Walk a mapping like "Semana 14-20 dic/01 Lun 0700 ..." from the root, creating missing folders."""
    folder_q = f" and mimeType = '{FOLDER_MIME}'"
    parent, created_any, parts = root, False, [p for p in path.split("/") if p]
    for i, part in enumerate(parts):
        found = list_children(svc, parent, folder_q + f" and name = '{q(part)}'")
        if found:
            parent = found[0]["id"]
            continue
        body = {"name": part, "mimeType": FOLDER_MIME, "parents": [parent]}
        if i == len(parts) - 1:
            body["appProperties"] = {APP_KEY: project}
        parent = svc.files().create(body=body, fields="id").execute()["id"]
        created_any = True
    return parent, path, created_any


def find_or_create_subfolder(svc, root, project, mapping):
    if "/" in mapping.get(project, ""):
        return find_or_create_path(svc, root, mapping[project], project)
    folder_q = f" and mimeType = '{FOLDER_MIME}'"
    tagged = list_children(
        svc,
        root,
        folder_q + f" and appProperties has {{ key='{APP_KEY}' and value='{q(project)}' }}",
    )
    if tagged:
        return tagged[0]["id"], tagged[0]["name"], False
    folders = list_children(svc, root, folder_q)
    wanted = mapping.get(project)
    if wanted:
        for f in folders:
            if f["name"] == wanted:
                return f["id"], f["name"], False
        name = wanted
    else:
        numbers = [int(m.group(1)) for f in folders if (m := re.match(r"^(\d+)\s", f["name"]))]
        name = f"{max(numbers, default=0) + 1:02d} Video · {project}"
    created = svc.files().create(
        body={
            "name": name,
            "mimeType": FOLDER_MIME,
            "parents": [root],
            "appProperties": {APP_KEY: project},
        },
        fields="id, name",
    ).execute()
    return created["id"], created["name"], True


def upload(svc, folder_id, path):
    from googleapiclient.http import MediaFileUpload

    name = drive_name(path)
    existing = list_children(
        svc, folder_id, f" and name = '{name}' and mimeType != '{FOLDER_MIME}'"
    )
    local_md5 = md5(path)
    if existing and existing[0].get("md5Checksum") == local_md5:
        return "sin cambios (ya estaba igual)"
    media = MediaFileUpload(path, mimetype="video/mp4", resumable=True, chunksize=16 * 1024 * 1024)
    if existing:
        req = svc.files().update(fileId=existing[0]["id"], media_body=media, fields="id")
        verb = "actualizado (nueva versión)"
    else:
        req = svc.files().create(
            body={"name": name, "parents": [folder_id]}, media_body=media, fields="id"
        )
        verb = "subido"
    done = None
    while done is None:
        status, done = req.next_chunk()
        if status:
            print(f"  {int(status.progress() * 100)} %", flush=True)
    return verb


def upload_extras(svc, folder_id, project_dir):
    """Add miniatura.png and the post text next to the video, only if the folder has none."""
    from googleapiclient.http import MediaFileUpload

    extras = [
        (project_dir / "portada" / "miniatura.png", "miniatura.png", "image/png", None),
        (project_dir / "publicacion.md", "Texto de la publicación", "text/markdown", DOC_MIME),
    ]
    for path, name, source_mime, target_mime in extras:
        if not path.is_file() or list_children(svc, folder_id, f" and name = '{q(name)}'"):
            continue
        body = {"name": name, "parents": [folder_id]}
        if target_mime:
            body["mimeType"] = target_mime
        svc.files().create(
            body=body, media_body=MediaFileUpload(str(path), mimetype=source_mime), fields="id"
        ).execute()
        print(f"  {name}: subido")


def main(argv):
    dry = "--dry-run" in argv
    paths = [a for a in argv if a != "--dry-run"]
    mapping = {k: v for k, v in json.loads(MAP_FILE.read_text("utf-8")).items() if not k.startswith("_")}
    todo = plan(paths)
    if not todo:
        print("No hay videos nuevos para subir.")
        return 0
    if dry:
        for (proj, _), p in todo.items():
            dest = mapping.get(proj, "(subcarpeta nueva «NN Video · " + proj + "»)")
            print(f"[simulación] {p} -> {dest}/{drive_name(p)}")
        return 0
    missing = [v for v in ("GDRIVE_CLIENT_ID", "GDRIVE_CLIENT_SECRET", "GDRIVE_REFRESH_TOKEN", "DRIVE_ROOT_ID") if not os.environ.get(v)]
    if missing:
        print("Faltan secretos del repositorio: " + ", ".join(missing) + ". No se subió nada.")
        return 0
    svc = drive_service()
    root = os.environ["DRIVE_ROOT_ID"]
    for (proj, _), p in todo.items():
        folder_id, name, created = find_or_create_subfolder(svc, root, proj, mapping)
        if created:
            print(f"Subcarpeta creada: {name}")
        size = os.path.getsize(p) / 1e6
        print(f"{p} ({size:.1f} MB) -> {name}/{drive_name(p)}")
        print(f"  {upload(svc, folder_id, p)}")
        upload_extras(svc, folder_id, Path(p).parent.parent)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

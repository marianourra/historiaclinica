#!/usr/bin/env bash
# Respaldo del consultorio: la base y los documentos.
# La contraseña de la base está en ~/.config/consultorio-hc/pgpass.
# La clave de Storage está en ~/.config/consultorio-hc/storage.key.
# Ninguna de las dos se sube al repositorio.
# El agente com.consultoriohc.backup lo corre en esta Mac y guarda
# el resultado en iCloud Drive/Consultorio-HC-backups.
set -euo pipefail

PGPASSFILE="${PGPASSFILE:-$HOME/.config/consultorio-hc/pgpass}"
export PGPASSFILE

LOG="$HOME/Library/Logs/consultorio-hc-backup.log"
mkdir -p "$(dirname "$LOG")"
exec >>"$LOG" 2>&1
echo "---- $(date '+%Y-%m-%d %H:%M:%S') ----"

if [[ ! -f "$PGPASSFILE" ]]; then
  echo "Falta la contraseña guardada en esta Mac ($PGPASSFILE)."
  exit 1
fi
chmod 600 "$PGPASSFILE" 2>/dev/null || true

pg_dump_bin=""
if [[ -x "/Applications/Postgres.app/Contents/Versions/latest/bin/pg_dump" ]]; then
  pg_dump_bin="/Applications/Postgres.app/Contents/Versions/latest/bin/pg_dump"
elif command -v pg_dump >/dev/null 2>&1; then
  pg_dump_bin="$(command -v pg_dump)"
elif [[ -x "/opt/homebrew/opt/libpq/bin/pg_dump" ]]; then
  pg_dump_bin="/opt/homebrew/opt/libpq/bin/pg_dump"
elif [[ -x "/usr/local/opt/libpq/bin/pg_dump" ]]; then
  pg_dump_bin="/usr/local/opt/libpq/bin/pg_dump"
else
  echo "No está instalado pg_dump. Abrí Postgres.app o instalá el cliente de Postgres."
  exit 1
fi

DEFAULT_OUT="$HOME/Library/Mobile Documents/com~apple~CloudDocs/Consultorio-HC-backups"
OUT="${BACKUP_DIR:-$DEFAULT_OUT}"
mkdir -p "$OUT"

skip_dump=0
if [[ "${SCHEDULED:-}" == "1" ]]; then
  recent="$(find "$OUT" -maxdepth 1 -name 'historiaclinica-*.dump' -mtime -6 2>/dev/null | head -n 1 || true)"
  if [[ -n "$recent" ]]; then
    echo "Ya hay un respaldo de la base de esta semana: $(basename "$recent")"
    skip_dump=1
  fi
fi

if [[ "$skip_dump" -eq 0 ]]; then
  STAMP="$(date +%Y-%m-%d)"
  DEST="$OUT/historiaclinica-$STAMP.dump"
  if [[ -e "$DEST" ]]; then
    DEST="$OUT/historiaclinica-$STAMP-$(date +%H%M).dump"
  fi
  PARTIAL="${DEST}.partial"
  rm -f "$PARTIAL"
  trap 'rm -f "$PARTIAL"' EXIT

  # El usuario y el servidor no son secretos. La contraseña la aporta pgpass.
  DATABASE_URL="postgresql://postgres.jeneavcgnaaufvdxkewb@aws-0-us-east-1.pooler.supabase.com:5432/postgres?sslmode=require"

  "$pg_dump_bin" "$DATABASE_URL" \
    --no-owner \
    --no-privileges \
    --format=custom \
    --file "$PARTIAL"

  mv "$PARTIAL" "$DEST"
  trap - EXIT

  python3 - "$OUT" <<'PY'
import pathlib, sys
folder = pathlib.Path(sys.argv[1])
dumps = sorted(folder.glob("historiaclinica-*.dump"), key=lambda p: p.stat().st_mtime, reverse=True)
for old in dumps[8:]:
    old.unlink()
    print(f"Copia vieja eliminada: {old.name}")
PY

  echo "Respaldo de la base guardado en iCloud Drive/Consultorio-HC-backups/$(basename "$DEST")"
fi

python3 - "$OUT" <<'PY'
import json, os, sys, urllib.error, urllib.parse, urllib.request
from pathlib import Path

out = Path(sys.argv[1])
key_path = Path.home() / ".config" / "consultorio-hc" / "storage.key"
if not key_path.exists():
    print("Documentos: falta la clave de Storage en esta Mac. La base igual se respalda.")
    raise SystemExit(0)

key = key_path.read_text(encoding="utf-8").strip()
if not key:
    print("Documentos: la clave de Storage está vacía. La base igual se respalda.")
    raise SystemExit(0)

base = "https://jeneavcgnaaufvdxkewb.supabase.co"
bucket = "patient-documents"
dest_root = out / "Documentos"
dest_root.mkdir(parents=True, exist_ok=True)

def call(method, url, body=None):
    data = None if body is None else json.dumps(body).encode()
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header("Authorization", f"Bearer {key}")
    req.add_header("apikey", key)
    if body is not None:
        req.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(req, timeout=120) as res:
            return res.read()
    except urllib.error.HTTPError as err:
        print(f"Documentos: no se pudieron copiar (error {err.code}).")
        raise SystemExit(1)

def list_prefix(prefix):
    found = []
    offset = 0
    while True:
        raw = call(
            "POST",
            f"{base}/storage/v1/object/list/{bucket}",
            {
                "prefix": prefix,
                "limit": 100,
                "offset": offset,
                "sortBy": {"column": "name", "order": "asc"},
            },
        )
        batch = json.loads(raw.decode())
        if not isinstance(batch, list):
            print("Documentos: la lista de archivos no tiene el formato esperado.")
            raise SystemExit(1)
        if not batch:
            break
        for item in batch:
            name = str(item.get("name") or "")
            if not name or name == ".emptyFolderPlaceholder":
                continue
            if item.get("id") is None:
                found.extend(list_prefix(f"{prefix}{name}/"))
            else:
                found.append(f"{prefix}{name}")
        if len(batch) < 100:
            break
        offset += 100
    return found

paths = list_prefix("")
kept = set()
copied = 0
for storage_path in paths:
    rel = Path(storage_path)
    if rel.is_absolute() or ".." in rel.parts:
        print(f"Documentos: se ignoró una ruta insegura.")
        continue
    target = dest_root.joinpath(*rel.parts)
    target.parent.mkdir(parents=True, exist_ok=True)
    quoted = urllib.parse.quote(storage_path, safe="/")
    data = call("GET", f"{base}/storage/v1/object/{bucket}/{quoted}")
    partial = target.with_name(target.name + ".partial")
    partial.write_bytes(data)
    partial.replace(target)
    kept.add(target.resolve())
    copied += 1

for existing in dest_root.rglob("*"):
    if existing.is_file() and existing.resolve() not in kept and not existing.name.endswith(".partial"):
        existing.unlink()

print(f"Documentos copiados a iCloud Drive/Consultorio-HC-backups/Documentos: {copied}")
PY

echo "No subas esa carpeta al repositorio público del sitio."

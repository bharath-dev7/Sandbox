#!/usr/bin/env bash
# Interactive Linux File Permission Practice Sandbox
# Runs safely inside a temporary directory and cleans up on exit.

set -euo pipefail

SANDBOX_DIR="$(mktemp -d /tmp/linux-perm-sandbox.XXXXXX)"

cleanup() {
  rm -rf "$SANDBOX_DIR"
}
trap cleanup EXIT

init_files() {
  rm -rf "${SANDBOX_DIR:?}/"*
  cat > "$SANDBOX_DIR/deploy.sh" <<'EOF'
#!/usr/bin/env bash
echo "Deploying from $(pwd)..."
EOF
  chmod 0644 "$SANDBOX_DIR/deploy.sh"

  echo "-----BEGIN DEMO PRIVATE KEY-----" > "$SANDBOX_DIR/secrets.key"
  chmod 0644 "$SANDBOX_DIR/secrets.key"

  echo "# Read-only documentation" > "$SANDBOX_DIR/README.md"
  chmod 0644 "$SANDBOX_DIR/README.md"

  mkdir -p "$SANDBOX_DIR/shared"
  chmod 0755 "$SANDBOX_DIR/shared"

  mkdir -p "$SANDBOX_DIR/dropbox"
  chmod 0755 "$SANDBOX_DIR/dropbox"
}

init_files

cat > "$SANDBOX_DIR/.sandbox_rc" <<EOF
export SANDBOX_DIR="$SANDBOX_DIR"
PS1='(perm-sandbox) \W\$ '

show_tasks() {
  cat <<'TASKS'
=== Linux File Permission Practice Tasks ===
1. Make deploy.sh executable (target mode: 755)      -> chmod +x deploy.sh (or chmod 755 deploy.sh)
2. Lock down secrets.key (target mode: 600)          -> chmod 600 secrets.key
3. Make README.md read-only (target mode: 444)       -> chmod 444 README.md
4. Set SGID on shared/ (target mode: 2775)           -> chmod 2775 shared
5. Set Sticky Bit on dropbox/ (target mode: 1777)    -> chmod 1777 dropbox

Helper commands:
  show_tasks      Show this task list
  check_progress  Verify your current permissions
  reset_sandbox   Restore initial file permissions
  exit            Leave and delete the temporary sandbox
TASKS
}

check_progress() {
  local passed=0
  local total=5
  local mode

  mode=\$(stat -c "%a" "\$SANDBOX_DIR/deploy.sh")
  if [[ "\$mode" == "755" ]]; then
    echo "[PASS] 1. deploy.sh is 755"
    ((passed++))
  else
    echo "[FAIL] 1. deploy.sh is \$mode (expected 755)"
  fi

  mode=\$(stat -c "%a" "\$SANDBOX_DIR/secrets.key")
  if [[ "\$mode" == "600" ]]; then
    echo "[PASS] 2. secrets.key is 600"
    ((passed++))
  else
    echo "[FAIL] 2. secrets.key is \$mode (expected 600)"
  fi

  mode=\$(stat -c "%a" "\$SANDBOX_DIR/README.md")
  if [[ "\$mode" == "444" ]]; then
    echo "[PASS] 3. README.md is 444"
    ((passed++))
  else
    echo "[FAIL] 3. README.md is \$mode (expected 444)"
  fi

  mode=\$(stat -c "%a" "\$SANDBOX_DIR/shared")
  if [[ "\$mode" == "2775" ]]; then
    echo "[PASS] 4. shared/ is 2775 (SGID)"
    ((passed++))
  else
    echo "[FAIL] 4. shared/ is \$mode (expected 2775)"
  fi

  mode=\$(stat -c "%a" "\$SANDBOX_DIR/dropbox")
  if [[ "\$mode" == "1777" ]]; then
    echo "[PASS] 5. dropbox/ is 1777 (Sticky Bit)"
    ((passed++))
  else
    echo "[FAIL] 5. dropbox/ is \$mode (expected 1777)"
  fi

  echo "Score: \$passed / \$total"
}

reset_sandbox() {
  chmod 0644 "\$SANDBOX_DIR/deploy.sh" "\$SANDBOX_DIR/secrets.key" "\$SANDBOX_DIR/README.md"
  chmod 0755 "\$SANDBOX_DIR/shared" "\$SANDBOX_DIR/dropbox"
  echo "Sandbox permissions reset."
}

cd "\$SANDBOX_DIR" || exit 1
clear 2>/dev/null || true
echo "Welcome to the Real Linux File Permission Sandbox!"
echo "Workspace: \$SANDBOX_DIR (auto-deleted on exit)"
echo ""
show_tasks
EOF

if [[ "${1:-}" == "--non-interactive" ]]; then
  echo "Sandbox created at $SANDBOX_DIR (non-interactive check OK)"
  ls -la "$SANDBOX_DIR"
  exit 0
fi

exec bash --rcfile "$SANDBOX_DIR/.sandbox_rc" -i

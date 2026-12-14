#!/usr/bin/env bash
# Build Clinch as SBPF v3 and deploy it to devnet.
# Devnet rejects SBPF v0-v2 deploys since SIMD-0500, and v3 needs the
# Solana 4.1.2 toolchain (platform-tools v1.54), pinned in Anchor.toml.
# Run from Ubuntu (WSL):  bash -l app/anchor/deploy-devnet.sh
set -euo pipefail
ANCHOR_DIR=$(cd "$(dirname "$0")" && pwd)
ROOT=$(cd "$ANCHOR_DIR/../.." && pwd)
BIN=$(ls -d ~/.local/share/solana/install/releases/4.1.2/*/bin | head -1)
SO="$ANCHOR_DIR/target/deploy/clinch.so"

echo "== build (downloads platform-tools v1.54 the first time)"
# A cut-off download leaves the folder without rust/lib, and cargo-build-sbf then
# treats it as installed. Remove it so the download starts over.
TOOLS=~/.cache/solana/v1.54/platform-tools
if [ -d "$TOOLS" ] && [ ! -d "$TOOLS/rust/lib" ]; then rm -rf ~/.cache/solana/v1.54; fi
(cd "$ANCHOR_DIR/programs/clinch" && "$BIN/cargo-build-sbf" --arch v3)
FLAGS=$(python3 -c "import struct,sys;print(struct.unpack_from('<I',open(sys.argv[1],'rb').read(64),48)[0])" "$SO")
echo "sbpf version flag: $FLAGS"
[ "$FLAGS" = 3 ] || { echo "Not an SBPF v3 build; stopping."; exit 1; }

RPC=$(grep -E '^SOLANA_RPC_URL=' "$ROOT/api/.env" | head -1 | cut -d= -f2- | tr -d '\r"')
cd "$ROOT"
echo "== close leftover buffers (refunds SOL)"
"$BIN/solana" program close --buffers --url "$RPC" --keypair keys/admin.json 2>&1 | sed "s#$RPC#<rpc>#g" | tail -2 || true
echo "== deploy"
"$BIN/solana" program deploy --url "$RPC" --keypair keys/admin.json --upgrade-authority keys/admin.json \
  --program-id "$ANCHOR_DIR/target/deploy/clinch-keypair.json" --max-sign-attempts 50 --use-rpc \
  "$SO" 2>&1 | sed "s#$RPC#<rpc>#g"

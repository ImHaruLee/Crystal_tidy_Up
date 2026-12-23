#!/bin/sh
# C++ -> WebAssembly -> js/wasm.js (base64) + 순수 JS 대체본. 필요: clang(wasm32), node, npx binaryen
set -e
cd "$(dirname "$0")"
OUT="${TMPDIR:-/tmp}/gemshop.wasm"
clang++ --target=wasm32 -O3 -ffast-math -nostdlib -fno-exceptions -fno-rtti -std=c++17 -fvisibility=hidden \
  -Wl,--no-entry -Wl,--export-dynamic -Wl,--export=gem_build -Wl,--export=gem_traits -Wl,--initial-memory=16777216 -Wl,-z,stack-size=262144 -Wl,--strip-all \
  -o "$OUT" cpp/gemgen.cpp cpp/physics.cpp
node -e '
const fs=require("fs"),b=fs.readFileSync(process.argv[1]);
fs.writeFileSync("js/wasm.js","// build.sh가 cpp/*.cpp에서 만든 파일입니다. 직접 고치지 마세요.\nwindow.GS=window.GS||{};\nGS.wasmReady=(async()=>{const s=atob(\""+b.toString("base64")+"\"),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);const{instance}=await WebAssembly.instantiate(u,{});return GS.wasm=instance.exports})();\n");
console.log("wasm",b.length,"bytes")' "$OUT"

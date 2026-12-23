#!/bin/bash
# Exercises android/scripts/check-generated-defaults.sh (CHT-2431) on the
# committed client and on small made-up ones. Needs no Java or Android SDK.
# Run:  bash scripts/check-generated-defaults.test.sh
set -uo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SCRIPT="$ROOT/android/scripts/check-generated-defaults.sh"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

fail=0
# expect <label> <pass|refuse> <directory> [text the refusal must have]
expect() {
    local out rc=0
    out="$("$SCRIPT" "$3" 2>&1)" || rc=$?
    if { [ "$2" = pass ] && [ $rc = 0 ]; } || { [ "$2" = refuse ] && [ $rc = 1 ] && [[ "$out" == *"${4:-}"* ]]; }; then
        echo "ok   $1"
    else
        echo "FAIL $1 (exit $rc)"; echo "$out"
        fail=1
    fi
}
# client <name>: an empty package, its path in $C
client() { C="$WORK/$1"; mkdir -p "$C/apis" "$C/models" "$C/infrastructure"; }

expect "the committed client" pass "$ROOT/android/core-api/src/generated/kotlin/sh/chaotic/api"

client missing
echo 'open suspend fun list(id: kotlin.String, sort: kotlin.String? = Sort.size, skip: kotlin.Int? = 0) {' >"$C/apis/FilesApi.kt"
expect "a type nothing declares" refuse "$C" "apis/FilesApi.kt: Sort"

client named
printf '%s\n' 'import x.models.FileSort' 'fun list(sort: FileSort? = FileSort.size) {' >"$C/apis/FilesApi.kt"
echo 'enum class FileSort(val value: kotlin.String) {' >"$C/models/FileSort.kt"
expect "an imported model" pass "$C"
echo 'fun list(sort: FileSort? = FileSort.size) {' >"$C/apis/FilesApi.kt"
expect "a model the file does not import" refuse "$C" "FileSort"

client nested
printf '%s\n' '    val match: Group.Match? = Match.all' '    enum class Match(val value: kotlin.String) {' >"$C/models/Group.kt"
expect "an enum the model declares itself" pass "$C"

client comment
echo '     * @param sort (optional, default to Sort.size) = Sort.size' >"$C/apis/FilesApi.kt"
expect "a comment" pass "$C"

[ "$fail" = 0 ] && echo "check-generated-defaults.sh tests passed"
exit "$fail"

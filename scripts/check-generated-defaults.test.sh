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

echo 'fun list(`value`: kotlin.String? = `Value`.a) {' >"$C/apis/FilesApi.kt"
expect "a type in backticks nothing declares" refuse "$C" "apis/FilesApi.kt: Value"
echo 'fun list(requestMethod: kotlin.String? = RequestMethod.GET) {' >"$C/apis/FilesApi.kt"
echo 'enum class RequestMethod {' >"$C/infrastructure/RequestMethod.kt"
expect "one of the generator's own types" refuse "$C" "RequestMethod"
echo 'class FilesApi(baseUrl: kotlin.String = ApiClient.BASE_URL) {' >"$C/apis/FilesApi.kt"
expect "the generator's base URL" pass "$C"

client named
printf '%s\n' 'import x.models.FileSort' 'fun list(sort: FileSort? = FileSort.size) {' >"$C/apis/FilesApi.kt"
echo 'enum class FileSort(val value: kotlin.String) {' >"$C/models/FileSort.kt"
expect "an imported model" pass "$C"
echo 'fun list(sort: FileSort? = FileSort.size) {' >"$C/apis/FilesApi.kt"
expect "a model the file does not import" refuse "$C" "FileSort"

printf '%s\n' 'import x.models.FileSort' 'fun list(sort: kotlin.String? = FileSort.size) {' >"$C/apis/FilesApi.kt"
expect "a model of the same name, for a parameter of another type" refuse "$C" "apis/FilesApi.kt: FileSort"

client nested
printf '%s\n' '    val match: Group.Match? = Match.all' '    enum class Match(val value: kotlin.String) {' >"$C/models/Group.kt"
expect "an enum the model declares itself" pass "$C"
printf '%s\n' '    val match: Rule.`In`? = `In`.all' '    enum class `In`(val value: kotlin.String) {' >"$C/models/Rule.kt"
expect "one in backticks" pass "$C"
echo '    val match: Match? = Match.all' >"$C/models/Rule.kt"
expect "a model nothing declares" refuse "$C" "models/Rule.kt: Match"
echo 'enum class Match(val value: kotlin.String) {' >"$C/models/Match.kt"
expect "a model used by another, which needs no import" pass "$C"

client comment
echo '     * sort: kotlin.String? = Sort.size' >"$C/apis/FilesApi.kt"
expect "a comment" pass "$C"

client empty
"$SCRIPT" "$C" >/dev/null 2>&1; rc=$?
if [ $rc = 2 ]; then echo "ok   an empty client is an error"; else echo "FAIL an empty client (exit $rc)"; fail=1; fi

[ "$fail" = 0 ] && echo "check-generated-defaults.sh tests passed"
exit "$fail"

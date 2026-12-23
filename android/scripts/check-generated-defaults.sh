#!/usr/bin/env bash
# Fail when the generated API client has a default value of a type that
# does not exist, which does not compile (CHT-2431):
#
#   android/scripts/check-generated-defaults.sh <the package's directory>
#
# The generator writes such a default for a query parameter declared
# `Literal["size", "oldest"] = "size"`: `sort: kotlin.String? = Sort.size`,
# with no `Sort` anywhere. `just ci` never compiles the client, so
# generate-api-client.sh runs this on what it generated.
#
# A default `Name.value` is fine when the parameter's own type is Name, and
# the file can see Name: it declares it, or models/Name.kt exists and the
# file imports it (one model sees another without). The type has to match
# because `sort: kotlin.String? = Sort.size` is as wrong in a file that
# happens to import a model called Sort.
set -euo pipefail

package="${1:?usage: $0 <directory with apis/ and models/>}"
[ -d "$package/apis" ] && [ -d "$package/models" ] || { echo "error: no apis/ and models/ in $package" >&2; exit 2; }

bad=""
scanned=0
while IFS= read -r file; do
    scanned=$((scanned + 1))
    # Comments repeat the default (`default to Sort.size`), so only code
    # counts. A name that is a Kotlin word comes in backticks (`Value`.a).
    # Each match becomes "<type> <Name>", without packages.
    pairs="$(grep -vE '^[[:space:]]*(\*|/)' "$file" | tr -d '`' \
        | grep -oE '[A-Za-z0-9_.>]+\?? = [A-Z][A-Za-z0-9_]*\.[A-Za-z_]' \
        | sed -E 's/^([A-Za-z0-9_]+\.)*([A-Za-z0-9_>]+)\?? = ([A-Za-z0-9_]+)\..$/\2 \3/' | sort -u || true)"
    while read -r type name; do
        [ -n "$name" ] || continue
        # The generator's own `baseUrl: String = ApiClient.BASE_URL`.
        [ "$name" = ApiClient ] && continue
        if [ "$type" = "$name" ]; then
            grep -qE "(class|object|interface) \`?$name([^A-Za-z0-9_]|\$)" "$file" && continue
            if [ -f "$package/models/$name.kt" ]; then
                case "$file" in "$package"/models/*) continue ;; esac
                grep -qE "^import .*\.\`?$name\`?\$" "$file" && continue
            fi
        fi
        bad="$bad  ${file#"$package"/}: $name"$'\n'
    done <<<"$pairs"
done < <(find "$package/apis" "$package/models" -name '*.kt' | sort)

if [ "$scanned" = 0 ]; then
    echo "error: no generated files in $package/apis or $package/models" >&2
    exit 2
fi
if [ -n "$bad" ]; then
    echo "error: the generated client has defaults that do not compile, of a type that does not exist or is not the parameter's:" >&2
    printf '%s' "$bad" >&2
    echo "Give the route's parameter a named enum (as AttachmentSort in backend/app/schemas/attachment.py)" >&2
    echo "instead of a Literal with a default." >&2
    exit 1
fi

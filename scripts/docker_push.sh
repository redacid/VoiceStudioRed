#!/usr/bin/env bash
# Push one image tag, retrying: registries drop uploads now and then ("unknown
# blob", 502), and layers already uploaded are skipped on the next try.
# Usage: scripts/docker_push.sh IMAGE:TAG
set -euo pipefail

attempts=4
delay="${DOCKER_PUSH_RETRY_DELAY:-15}"
for ((i = 1; ; i++)); do
  # shellcheck disable=SC2086  # DOCKER may be two words ("sudo docker")
  ${DOCKER:-docker} push "$1" && exit 0
  if ((i == attempts)); then
    echo "docker push $1 failed after $attempts attempts" >&2
    exit 1
  fi
  echo "docker push $1 failed (attempt $i of $attempts); retrying in $((delay * i))s" >&2
  sleep "$((delay * i))"
done

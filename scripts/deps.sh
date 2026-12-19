#!/usr/bin/env bash
# Check, and optionally install, what VoiceStudioRed needs to build and run
# from source on Linux and macOS. The full list with versions and reasons is in
# docs/install/dependencies.md; keep the two in sync.
#
#   scripts/deps.sh check   [group...]   report what is missing (exit 1 if any)
#   scripts/deps.sh install [group...]   install what is missing, then re-check
#
# Groups: core (git, curl, bun, uv, Node.js 22+), native (Rust, C toolchain and
# the libraries of the native desktop helper), packaging (local .deb/.rpm and
# AppImage tools). Default: core native.
#
# install asks before changing anything; YES=1 skips the question, DEPS_PM
# forces a package manager. System
# packages go through the distro's package manager (sudo); bun, uv and Rust use
# their official per-user installers, as the install docs describe.
# Windows: follow docs/install/windows.md#building-from-source instead.
set -uo pipefail

action=${1:-check}
[ $# -gt 0 ] && shift
groups=("$@")
[ ${#groups[@]} -eq 0 ] && groups=(core native)
case "$action" in check | install) ;; *)
  echo "usage: $0 check|install [core] [native] [packaging]" >&2
  exit 2
  ;;
esac
for g in "${groups[@]}"; do
  case "$g" in core | native | packaging) ;; *)
    echo "unknown group: $g (core, native, packaging)" >&2
    exit 2
    ;;
  esac
done
want() { [[ " ${groups[*]} " == *" $1 "* ]]; }

OS=$(uname -s)
case "$OS" in Linux | Darwin) ;; *)
  echo "Unsupported OS for this script ($OS). On Windows see docs/install/windows.md#building-from-source." >&2
  exit 2
  ;;
esac

# Tools installed by the per-user installers land here; see them without a new shell.
export PATH="$HOME/.bun/bin:$HOME/.local/bin:$HOME/.cargo/bin:$PATH"

# DEPS_PM=apt-get|dnf|pacman|zypper|brew overrides detection.
pm=${DEPS_PM:-}
if [ -n "$pm" ]; then
  :
elif [ "$OS" = Darwin ]; then
  command -v brew >/dev/null 2>&1 && pm=brew
else
  for c in apt-get dnf pacman zypper; do
    if command -v "$c" >/dev/null 2>&1; then
      pm=$c
      break
    fi
  done
fi

# Distro package for a logical requirement; empty = not packaged there.
pkg() {
  local item=$1
  case "$pm:$item" in
    apt-get:toolchain) echo build-essential ;;
    dnf:toolchain | zypper:toolchain) echo gcc gcc-c++ make ;;
    pacman:toolchain) echo base-devel ;;
    apt-get:pkg-config | zypper:pkg-config) echo pkg-config ;;
    dnf:pkg-config) echo pkgconf-pkg-config ;;
    pacman:pkg-config) echo pkgconf ;;
    apt-get:alsa) echo libasound2-dev ;;
    dnf:alsa) echo alsa-lib-devel ;;
    pacman:alsa) echo alsa-lib ;;
    zypper:alsa) echo alsa-devel ;;
    apt-get:x11) echo libx11-dev ;;
    dnf:x11 | zypper:x11) echo libX11-devel ;;
    pacman:x11) echo libx11 ;;
    apt-get:xtst) echo libxtst-dev ;;
    dnf:xtst | zypper:xtst) echo libXtst-devel ;;
    pacman:xtst) echo libxtst ;;
    apt-get:xkbcommon) echo libxkbcommon-dev ;;
    dnf:xkbcommon | zypper:xkbcommon) echo libxkbcommon-devel ;;
    pacman:xkbcommon) echo libxkbcommon ;;
    apt-get:wayland-client) echo libwayland-dev ;;
    dnf:wayland-client | zypper:wayland-client) echo wayland-devel ;;
    pacman:wayland-client) echo wayland ;;
    apt-get:openssl) echo libssl-dev ;;
    dnf:openssl) echo openssl-devel ;;
    pacman:openssl) echo openssl ;;
    zypper:openssl) echo libopenssl-devel ;;
    apt-get:xdo) echo libxdo-dev ;;
    dnf:xdo) echo libxdo-devel ;;
    pacman:xdo) echo xdotool ;;
    zypper:xdo) echo xdotool-devel ;;
    *:git | *:curl | *:fakeroot | *:zsyncmake) echo "${item/zsyncmake/zsync}" ;;
    brew:node | brew:nodejs) echo node ;;
    *:node) echo nodejs ;;
    apt-get:dpkg-deb) echo dpkg-dev ;;
    *:dpkg-deb) echo dpkg ;;
    apt-get:rpmbuild) echo rpm ;;
    pacman:rpmbuild) echo rpm-tools ;;
    *:rpmbuild) echo rpm-build ;;
    *:readelf) echo binutils ;;
  esac
}

missing=()   # human-readable list
sys_pkgs=()  # distro packages to install
user_tools=() # bun uv rust (official installers)
notes=()

need_pkg() { # item label
  missing+=("$2")
  local p
  p=$(pkg "$1")
  if [ -n "$p" ]; then
    # shellcheck disable=SC2206
    sys_pkgs+=($p)
  else
    notes+=("$2: install it manually (no package known for '${pm:-no package manager}')")
  fi
}
has() { command -v "$1" >/dev/null 2>&1; }

check_all() {
  missing=() sys_pkgs=() user_tools=() notes=()
  if want core; then
    has git || need_pkg git git
    has curl || need_pkg curl curl
    has bun || { missing+=(bun); user_tools+=(bun); }
    has uv || { missing+=(uv); user_tools+=(uv); }
    if ! has node; then
      need_pkg node "Node.js 22+"
    elif [ "$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)" -lt 22 ]; then
      missing+=("Node.js 22+ (found $(node -v))")
      notes+=("Node.js $(node -v) is too old: install 22+ from https://nodejs.org, NodeSource, or a version manager (fnm, nvm)")
    fi
  fi
  if want native; then
    has cargo || { missing+=("Rust / Cargo"); user_tools+=(rust); }
    if [ "$OS" = Darwin ]; then
      xcode-select -p >/dev/null 2>&1 || { missing+=("Xcode Command Line Tools"); user_tools+=(xcode); }
    else
      has cc || need_pkg toolchain "C toolchain (cc)"
      if has pkg-config; then
        local lib
        for lib in alsa x11 xtst xkbcommon wayland-client openssl; do
          pkg-config --exists "$lib" 2>/dev/null || need_pkg "$lib" "lib:$lib"
        done
      else
        need_pkg pkg-config pkg-config
        local lib
        for lib in alsa x11 xtst xkbcommon wayland-client openssl; do need_pkg "$lib" "lib:$lib"; done
      fi
      [ -f /usr/include/xdo.h ] || need_pkg xdo lib:xdo
    fi
  fi
  if want packaging && [ "$OS" = Linux ]; then
    local t
    for t in dpkg-deb fakeroot rpmbuild readelf zsyncmake; do has "$t" || need_pkg "$t" "$t"; done
  fi
}

report() {
  if [ ${#missing[@]} -eq 0 ]; then
    echo "All dependencies present (${groups[*]})."
    return 0
  fi
  echo "Missing (${groups[*]}):"
  printf '  - %s\n' "${missing[@]}"
  [ ${#notes[@]} -gt 0 ] && printf '  ! %s\n' "${notes[@]}"
  return 1
}

check_all
if [ "$action" = check ]; then
  report && exit 0
  if [ "${groups[*]}" = "core native" ]; then hint="make deps"; else hint="make deps DEPS_GROUPS=\"${groups[*]}\""; fi
  echo "Install them with: $hint   (or: $0 install ${groups[*]})"
  exit 1
fi

report && exit 0
# De-duplicate packages (several libraries share one package on some distros).
mapfile -t sys_pkgs < <(printf '%s\n' "${sys_pkgs[@]+"${sys_pkgs[@]}"}" | awk 'NF && !seen[$0]++')

echo
echo "Plan:"
if [ ${#sys_pkgs[@]} -gt 0 ]; then
  if [ -z "$pm" ]; then
    echo "  ! no supported package manager found; install manually: ${sys_pkgs[*]}"
    sys_pkgs=()
  else
    echo "  $pm: ${sys_pkgs[*]}"
  fi
fi
for t in "${user_tools[@]+"${user_tools[@]}"}"; do
  case $t in
    bun) echo "  bun: official installer (curl -fsSL https://bun.sh/install | bash)" ;;
    uv) echo "  uv: official installer (curl -LsSf https://astral.sh/uv/install.sh | sh)" ;;
    rust) echo "  Rust: rustup (curl https://sh.rustup.rs | sh -s -- -y)" ;;
    xcode) echo "  Xcode Command Line Tools: xcode-select --install (opens a system dialog)" ;;
  esac
done
if [ "${YES:-0}" != 1 ]; then
  if [ ! -t 0 ]; then
    echo "Not a terminal: re-run with YES=1 to install without asking." >&2
    exit 1
  fi
  read -r -p "Install now? [y/N] " answer
  case "$answer" in y | Y | yes | Yes) ;; *)
    echo "Nothing installed."
    exit 1
    ;;
  esac
fi

failed=0
if [ ${#sys_pkgs[@]} -gt 0 ]; then
  case $pm in
    apt-get) sudo apt-get update && sudo apt-get install -y "${sys_pkgs[@]}" ;;
    dnf) sudo dnf install -y "${sys_pkgs[@]}" ;;
    pacman) sudo pacman -S --needed --noconfirm "${sys_pkgs[@]}" ;;
    zypper) sudo zypper install -y "${sys_pkgs[@]}" ;;
    brew) brew install "${sys_pkgs[@]}" ;;
  esac || failed=1
fi
for t in "${user_tools[@]+"${user_tools[@]}"}"; do
  case $t in
    bun) curl -fsSL https://bun.sh/install | bash ;;
    uv) curl -LsSf https://astral.sh/uv/install.sh | sh ;;
    rust) curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y ;;
    xcode) xcode-select --install ;;
  esac || failed=1
done

echo
check_all
if report; then
  echo "Open a new terminal (or source ~/.cargo/env) so the new tools are on PATH."
  exit 0
fi
[ $failed -ne 0 ] && echo "Some installs failed; see the output above." >&2
exit 1

# Maintainer shortcuts; product development uses bun/uv directly.
# `make help` lists every target.
-include .env
export $(shell sed -n 's/^[[:space:]]*\(export[[:space:]]\+\)\?\([A-Za-z_][A-Za-z0-9_]*\)=.*/\2/p' .env 2>/dev/null)

BUN_BIN ?= $(shell command -v bun 2>/dev/null || printf '%s/.bun/bin/bun' "$$HOME")
export PATH := $(dir $(BUN_BIN)):$(PATH)

.PHONY: help release release-dry release-publish virustotal dockerhub-overview dockerhub-overview-dry test test-backend test-electron \
	setup dev web api deps deps-check native native-check \
	docker-base docker-base-cpu docker-base-gpu docker-app docker-app-cpu docker-app-gpu \
	docker-build docker-push-base docker-push-app docker-push docker-base-hash \
	docker-push-base-cpu docker-push-base-gpu docker-push-app-cpu docker-push-app-gpu \
	docker-run docker-run-cpu docker-run-gpu docker-up docker-logs docker-stop \
	deb rpm linux-packages linux-packages-check test demo-build demo-gif demo-tour demo-try \
	docs docs-serve docs-publish \
	runpod-gpus runpod-create runpod-status runpod-start runpod-stop runpod-terminate runpod-deploy

.DEFAULT_GOAL := help

PYTHON ?= python3

# ── Docker image settings (override on the command line) ─────────────────
# Two layers: a base image per flavor (system + Python deps, rebuilt rarely)
# and an app image for the current version on top of it.
#   redacid/voicestudiored:base-cpu      redacid/voicestudiored:base-gpu
#   redacid/voicestudiored:<version>-cpu redacid/voicestudiored:<version>-gpu
#   (+ latest-cpu / latest-gpu)
VERSION      := $(shell sed -nE 's/^[[:space:]]*"version":[[:space:]]*"([^"]+)".*/\1/p' package.json | head -n1)
BUILD_COMMIT ?= $(shell git rev-parse HEAD 2>/dev/null || echo unknown)
IMAGE        ?= redacid/voicestudiored
IMAGE_TAG    ?= $(VERSION)
# GPU clouds run x86-64; pin it so Apple Silicon hosts build the same image.
PLATFORM     ?= linux/amd64
DOCKER       ?= docker
DOCKER_BUILD_ARGS ?=
BASE_FROM_cpu ?= python:3.12-slim-bookworm
BASE_FROM_gpu ?= pytorch/pytorch:2.10.0-cuda12.8-cudnn9-runtime
FLAVORS      := cpu gpu
# AGPL-3.0 §6: every image names its licence and the exact source commit (FORK.md).
SOURCE_URL   ?= https://github.com/redacid/VoiceStudioRed
OCI_LABELS    = --label org.opencontainers.image.licenses=AGPL-3.0-only \
		--label org.opencontainers.image.source=$(SOURCE_URL) \
		--label org.opencontainers.image.revision=$(BUILD_COMMIT) \
		--label org.opencontainers.image.version=$(VERSION) \
		--label org.opencontainers.image.title="VoiceStudioRed" \
		--label org.opencontainers.image.description="Based on github.com/debpalash/VoiceStudio (AGPL-3.0); see FORK.md"
# Dockerfile.base's torch flavor for each image flavor.
torch_flavor = $(if $(filter gpu,$(1)),cuda,cpu)

# docker-run settings
FLAVOR      ?= cpu
PORT        ?= 3900
DATA_VOLUME ?= omnivoice-data
CONTAINER   ?= voicestudio
DOCKER_RUN_ARGS ?=

help: ## Show this help
	@awk 'BEGIN {FS = ":.*## "} /^[a-zA-Z0-9_ -]+:.*## / {printf "  \033[36m%-34s\033[0m %s\n", $$1, $$2}' $(MAKEFILE_LIST)

# ── Tests ────────────────────────────────────────────────────────────────
# The backend suite with bounded resources: TEST_JOBS xdist workers (not one
# per core: every worker imports torch), and on Linux a systemd cgroup capping
# RAM (no swap) and CPU so a runaway test is OOM-killed instead of freezing the
# desktop. Per-test memory is also budgeted in tests/conftest.py.
TEST_JOBS ?= 4
TEST_MEM  ?= 12G
TEST_CPU  ?= 400%
TEST_ARGS ?= tests/ -q
TEST_CAP   = $(shell command -v systemd-run >/dev/null 2>&1 && systemd-run --user --scope --quiet true >/dev/null 2>&1 && \
	echo "systemd-run --user --scope --quiet -p MemoryMax=$(TEST_MEM) -p MemorySwapMax=0 -p CPUQuota=$(TEST_CPU)")

test: test-backend test-electron ## Run the same backend and Electron checks as CI

# backend/tests has its own conftest, so it runs separately (as in CI), unless
# TEST_ARGS narrows the run.
test-backend: ## Backend tests with capped RAM/CPU: make test-backend [TEST_JOBS=4 TEST_MEM=12G TEST_ARGS="tests/x.py"]
	$(TEST_CAP) uv run python -m pytest -n $(TEST_JOBS) $(TEST_ARGS)
	@if [ "$(TEST_ARGS)" = "tests/ -q" ]; then $(TEST_CAP) uv run python -m pytest -q backend/tests/; fi

# The "Tests (Electron)" CI job: Node version gate, root frontend tests
# (tests/frontend), then typecheck, renderer tests, builds and packaging contract.
test-electron: ## Electron tests as CI runs them (bun run test plus tests/frontend and builds)
	node --test electron/tests/node-version.test.mjs
	"$(BUN_BIN)" run test:frontend
	"$(BUN_BIN)" run check:electron

# ── Local run ────────────────────────────────────────────────────────────

setup: ## Install JS deps and prepare the Python backend (run once; `make deps` first)
	@scripts/deps.sh check core || { echo "Run 'make deps' to install them."; exit 2; }
	"$(BUN_BIN)" install
	"$(BUN_BIN)" run setup:api

dev: ## Run the Electron desktop app with hot reload (builds the native helper first)
	@$(MAKE) --no-print-directory native || { \
		echo "WARNING: native helper not built: the global dictation shortcut, typing into"; \
		echo "         other apps and the tray will not work. Run 'make deps', then"; \
		echo "         'make native', and restart the app."; }
	"$(BUN_BIN)" run dev

# ── Dependencies ─────────────────────────────────────────────────────────
# One source for what a source checkout needs: scripts/deps.sh (Linux: apt,
# dnf, pacman, zypper; macOS: Homebrew + Xcode CLT). Full list with reasons:
# docs/install/dependencies.md. GROUPS: core native packaging.
DEPS_GROUPS ?= core native

deps-check: ## Report missing build/run dependencies: make deps-check [DEPS_GROUPS="core native packaging"]
	@scripts/deps.sh check $(DEPS_GROUPS)

deps: ## Install missing dependencies (asks first; YES=1 skips): make deps [DEPS_GROUPS=...]
	@scripts/deps.sh install $(DEPS_GROUPS)

# ── Native desktop helper ────────────────────────────────────────────────
# Electron's dev mode runs native/desktop-bridge/target/debug/voicestudio-desktop-bridge
# for the global shortcut, typing into other apps, the tray and watch folders.
NATIVE_MANIFEST := native/desktop-bridge/Cargo.toml

native-check: ## Check the tools and libraries the native helper needs
	@scripts/deps.sh check native || { echo "Run 'make deps' to install them."; exit 2; }

native: native-check ## Build the native helper used by `make dev` (shortcut, typing, tray)
	cargo build --manifest-path $(NATIVE_MANIFEST)

# ── Documentation site ───────────────────────────────────────────────────
# mkdocs.yml + docs/ → https://redacid.github.io/VoiceStudioRed/. The date also
# pins what they depend on; move it together with the versions.
MKDOCS = uvx --exclude-newer 2026-12-01 --with mkdocs-shadcn==0.13.0 mkdocs@1.6.1

docs: ## Build the documentation site into tmp/site; fails on broken links
	$(MKDOCS) build --strict

docs-serve: ## Preview the documentation site at http://127.0.0.1:8000 with live reload
	$(MKDOCS) serve

docs-publish: ## Build the documentation site and push it to the gh-pages branch (CI does it on every release)
	$(MKDOCS) gh-deploy --strict --force --message "Documentation {sha}"

# ── Tour GIFs ──────────────────────────────────────────────────────────
# docs/media/electron/voicestudio.gif (English captions) and voicestudio-uk.gif,
# recorded from scripts/demo/scenario.yaml by scripts/demo/record.mjs; demo-tour
# records tour.yaml, the whole app with RunPod played by a local fake. The app
# runs on data of its own in tmp/demo; without a display it runs in xvfb-run.
DEMO_SCENARIO ?= scripts/demo/scenario.yaml
DEMO_OUT      ?= docs/media/electron
DEMO_ARGS     ?=
DEMO_RECORD    = $(if $(or $(DISPLAY),$(WAYLAND_DISPLAY)),,xvfb-run -a -s "-screen 0 1920x1080x24") \
	node --no-warnings scripts/demo/record.mjs --scenario "$(DEMO_SCENARIO)" --out "$(DEMO_OUT)"

demo-build:
	cd electron && "$(BUN_BIN)" run build

demo-gif: demo-build ## Re-record the README tour GIFs [DEMO_ARGS="--lang en --var script='Hello'"]
	BUN_BIN="$(BUN_BIN)" $(DEMO_RECORD) $(DEMO_ARGS)

demo-tour: ## Re-record the full tour of the app, RunPod included, into tour.gif and tour-uk.gif
	$(MAKE) demo-gif DEMO_SCENARIO=scripts/demo/tour.yaml

demo-try: demo-build ## Try some steps without touching the GIFs: make demo-try STEPS=4,5 [DEMO_SCENARIO=scripts/demo/tour.yaml]
	BUN_BIN="$(BUN_BIN)" $(DEMO_RECORD) --out tmp/demo-try $(if $(STEPS),--steps $(STEPS)) $(DEMO_ARGS)

web: ## Run backend (:3900) + renderer in a browser (:3901)
	"$(BUN_BIN)" run dev:web

api: ## Run only the backend API with auto-reload (:3900)
	"$(BUN_BIN)" run dev:api

# ── Docker images ────────────────────────────────────────────────────────

docker-base: $(addprefix docker-base-,$(FLAVORS)) ## Build both base images (cpu + gpu)

docker-base-cpu docker-base-gpu: docker-base-%: ## Build one base image: IMAGE:base-cpu / base-gpu
	$(DOCKER) build -f deploy/Dockerfile.base --platform $(PLATFORM) \
		--build-arg BASE_IMAGE=$(BASE_FROM_$*) --build-arg FLAVOR=$(call torch_flavor,$*) \
		$(OCI_LABELS) $(DOCKER_BUILD_ARGS) -t $(IMAGE):base-$* .

docker-app: $(addprefix docker-app-,$(FLAVORS)) ## Build both app images for the current version

docker-app-cpu docker-app-gpu: docker-app-%: ## Build one app image on IMAGE:base-*: IMAGE:<version>-cpu / -gpu
	$(DOCKER) build -f deploy/Dockerfile.app --platform $(PLATFORM) \
		--build-arg BASE_IMAGE=$(IMAGE):base-$* \
		--build-arg BUILD_COMMIT=$(BUILD_COMMIT) $(OCI_LABELS) $(DOCKER_BUILD_ARGS) \
		-t $(IMAGE):$(IMAGE_TAG)-$* -t $(IMAGE):latest-$* .

docker-build: docker-base docker-app ## Build everything: both bases, then both app images

docker-push-base: $(addprefix docker-push-base-,$(FLAVORS)) ## Push both base images

docker-push-base-cpu docker-push-base-gpu: docker-push-base-%: ## Push one base image
	DOCKER="$(DOCKER)" scripts/docker_push.sh $(IMAGE):base-$*

docker-push-app: $(addprefix docker-push-app-,$(FLAVORS)) ## Push both app images (<version>-* and latest-*)

docker-push-app-cpu docker-push-app-gpu: docker-push-app-%: ## Push one app image (<version>-* and latest-*)
	DOCKER="$(DOCKER)" scripts/docker_push.sh $(IMAGE):$(IMAGE_TAG)-$* && DOCKER="$(DOCKER)" scripts/docker_push.sh $(IMAGE):latest-$*

# Everything a base image is built from; CI reuses a pushed base while this is unchanged.
BASE_INPUTS := deploy/Dockerfile.base deploy/torch-constraints.txt deploy/uv-overrides.txt pyproject.toml
docker-base-hash: ## Print the base-image input hash for FLAVOR=cpu|gpu (CI tag base-<flavor>-<hash>)
	@{ cat $(BASE_INPUTS); echo "$(BASE_FROM_$(FLAVOR)) $(call torch_flavor,$(FLAVOR))"; } | sha256sum | cut -c1-12

docker-push: docker-push-base docker-push-app ## Push all images to Docker Hub (run docker login first)

dockerhub-overview: ## Sync deploy/dockerhub-overview.md to Docker Hub (DOCKERHUB_USERNAME/DOCKERHUB_TOKEN in .env)
	DOCKERHUB_IMAGE=$(IMAGE) $(PYTHON) scripts/dockerhub_overview.py

dockerhub-overview-dry: ## Validate the Docker Hub overview without sending it
	DOCKERHUB_IMAGE=$(IMAGE) $(PYTHON) scripts/dockerhub_overview.py --dry-run

# Local runs reuse one admin key, generated on first run and kept in the
# git-ignored .env (an exported OMNIVOICE_API_KEY wins).
API_KEY_FILE := .env
define ensure_api_key
	@if [ -z "$$OMNIVOICE_API_KEY" ] && ! grep -qs '^OMNIVOICE_API_KEY=' $(API_KEY_FILE); then \
		echo "OMNIVOICE_API_KEY=$$(python3 -c 'import secrets; print(secrets.token_urlsafe(32))')" >> $(API_KEY_FILE); \
		echo "Generated OMNIVOICE_API_KEY in $(API_KEY_FILE)"; \
	fi
endef
api_key = $${OMNIVOICE_API_KEY:-$$(sed -n 's/^OMNIVOICE_API_KEY=//p' $(API_KEY_FILE) | head -n1)}

docker_run = $(DOCKER) run --rm --name $(CONTAINER) \
		$(if $(filter gpu,$(1)),--gpus all) \
		-p 127.0.0.1:$(PORT):3900 \
		-e OMNIVOICE_API_KEY="$(api_key)" -e HF_TOKEN \
		-v $(DATA_VOLUME):/app/omnivoice_data \
		$(IMAGE):$(IMAGE_TAG)-$(1)

docker-run: docker-run-$(FLAVOR) ## Run the local app image in the foreground: make docker-run [FLAVOR=cpu|gpu]

docker-run-cpu docker-run-gpu: docker-run-%: ## Run the local cpu / gpu app image in the foreground (Ctrl+C stops)
	$(ensure_api_key)
	@echo "VoiceStudioRed: http://localhost:$(PORT)"
	$(subst --rm ,--rm -it ,$(call docker_run,$*)) $(DOCKER_RUN_ARGS)

docker-up: ## Start the local app image in the background: make docker-up [FLAVOR=cpu|gpu]
	$(ensure_api_key)
	$(subst --rm ,--rm -d ,$(call docker_run,$(FLAVOR))) $(DOCKER_RUN_ARGS)
	@echo "VoiceStudioRed: http://localhost:$(PORT)  (make docker-logs / make docker-stop)"

docker-logs: ## Follow logs of the background container
	$(DOCKER) logs -f $(CONTAINER)

docker-stop: ## Stop the background container (data volume is kept)
	$(DOCKER) stop $(CONTAINER)

# ── Linux packages (local build) ─────────────────────────────────────────
# Builds the Electron desktop app as .deb / .rpm into electron/release/.
# Host needs: bun, uv, cargo (native helper), dpkg-deb + fakeroot (deb),
# rpmbuild (rpm). The host's uv is bundled, as the release workflow does.
# The in-app updater is baked OFF: apt/dnf own updates, and the built-in feed
# is upstream's (it would replace this fork with an upstream build).
LINUX_PKG_TARGETS ?= deb rpm
LINUX_PKG_ENV = VOICESTUDIO_DISABLE_UPDATER=1 \
	VOICESTUDIO_BUNDLED_UV="$$(command -v uv)" \
	VOICESTUDIO_UPDATE_CHANNEL=electron-stable-linux-x64

linux-packages-check: native-check ## Check the host tools needed for make deb / rpm
	@test "$$(uname -s)-$$(uname -m)" = Linux-x86_64 || { echo "deb/rpm builds need a Linux x86_64 host"; exit 2; }
	@missing=""; \
	for t in uv $(if $(filter deb,$(LINUX_PKG_TARGETS)),dpkg-deb fakeroot) $(if $(filter rpm,$(LINUX_PKG_TARGETS)),rpmbuild); do \
		command -v $$t >/dev/null 2>&1 || missing="$$missing $$t"; \
	done; \
	test -x "$(BUN_BIN)" || missing="$$missing bun"; \
	if [ -n "$$missing" ]; then \
		echo "missing tools:$$missing"; \
		echo "  Install them with: make deps DEPS_GROUPS=\"core native packaging\""; \
		exit 2; \
	fi

deb: LINUX_PKG_TARGETS = deb
rpm: LINUX_PKG_TARGETS = rpm
deb: linux-packages ## Build a local .deb into electron/release/ (updater off)
rpm: linux-packages ## Build a local .rpm into electron/release/ (updater off)

linux-packages: linux-packages-check ## Build local .deb and .rpm into electron/release/ (updater off)
	"$(BUN_BIN)" install --frozen-lockfile
	cd electron && $(LINUX_PKG_ENV) "$(BUN_BIN)" run build:web
	cd electron && $(LINUX_PKG_ENV) "$(BUN_BIN)" x electron-vite build
	cd electron && $(LINUX_PKG_ENV) node tests/packaging-contract.mjs
	cd electron && $(LINUX_PKG_ENV) "$(BUN_BIN)" x electron-builder --config electron-builder.config.mjs \
		--linux $(LINUX_PKG_TARGETS) --x64 --publish never
	@ls -1 electron/release/*.deb electron/release/*.rpm 2>/dev/null || true

# ── RunPod (GPU pod with the app image; settings in .env, see scripts/runpod.mjs)

RUNPOD := node scripts/runpod.mjs

runpod-gpus: ## List RunPod GPUs that can run the image, with prices
	$(RUNPOD) gpus

runpod-create: ## Create a pod from IMAGE:<version>-gpu and wait until it answers (DRY_RUN=1 shows the request)
	$(RUNPOD) create $(if $(DRY_RUN),--dry-run)

runpod-status: ## Show the pod, backend URL and where to find the key
	$(RUNPOD) status

runpod-start: ## Start the stopped pod and wait until it answers
	$(RUNPOD) start

runpod-stop: ## Stop the pod (billing stops, its volume is kept)
	$(RUNPOD) stop

runpod-terminate: ## Delete the pod and its pod volume
	$(RUNPOD) terminate

runpod-deploy: docker-app-gpu ## Build and push the GPU app image, then create the pod
	DOCKER="$(DOCKER)" scripts/docker_push.sh $(IMAGE):$(IMAGE_TAG)-gpu
	RUNPOD_IMAGE=$(IMAGE):$(IMAGE_TAG)-gpu $(RUNPOD) create

# ── Release ──────────────────────────────────────────────────────────────

release: ## Cut a release: asks stable/beta, draft/publish, then confirms
	uv run python scripts/release.py

release-dry: ## Show the release plan, change nothing
	uv run python scripts/release.py --dry-run

release-publish: ## Publish an existing draft: make release-publish TAG=v0.5.8
	@test -n "$(TAG)" || { echo "usage: make release-publish TAG=vX.Y.Z[-beta.N]"; exit 2; }
	uv run python scripts/release.py --publish $(TAG)

virustotal: export VIRUSTOTAL_FILE = $(FILE)
virustotal: ## Upload committed HEAD source ZIP, or make virustotal FILE=/path/to/public/file
	$(PYTHON) scripts/virustotal.py

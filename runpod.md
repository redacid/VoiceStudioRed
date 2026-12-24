# Rent a GPU on RunPod

The app can rent one RunPod GPU pod running the GPU image and use it as its
backend: **Settings → Sharing & Remote Access → RunPod GPU pod**. RunPod is contacted only after
you enter your RunPod API key, and only when you act there. RunPod bills you
directly.

The tour below starts with these steps, then opens the rest of the app. The pod in it is
simulated and the prices are samples.

<img src="media/electron/tour.gif" alt="The full tour: renting a GPU on RunPod, then every section of the app" width="100%" loading="lazy" />

## Create a pod

![Choosing a GPU by memory, hourly price and availability](media/electron/runpod-gpu-picker.png)

1. Build and push the GPU image to a registry RunPod can pull from
   (`make docker-app-gpu && make docker-push-app`, see [Docker](install/docker.md)),
   giving `redacid/voicestudiored:<version>-gpu`.
2. Create an API key with **All** permissions on runpod.io (Settings > API Keys)
   and paste it under **RunPod API key**. It is stored encrypted with the OS
   keychain; without a usable keychain it is kept only until the app quits.
3. Check the **Docker image**, click **Load GPUs** to choose a GPU by price and
   availability (only NVIDIA GPUs offered with CUDA 12.8+ are listed), and pick
   where the data lives: a pod volume (deleted with the pod) or one of your
   network volumes (outlives the pod and ties it to its data center).
4. **Create pod**. The pod exposes `3900/http`, mounts the data at
   `/app/omnivoice_data`, and gets a newly generated `OMNIVOICE_API_KEY`. The app
   waits for it to run and answer `/health` (the first start downloads models),
   then switches to it as the remote backend at
   `https://<pod id>-3900.proxy.runpod.net` and reloads.
   The section then shows the **backend device** the pod reports on `/health`
   (for example `cuda (NVIDIA GeForce RTX 3090)`) and warns when it is `cpu`:
   the image is not a `-gpu` build, or the pod backend's processing device is
   pinned to CPU. **Pod access key** copies that `OMNIVOICE_API_KEY`, e.g. to
   sign in to the pod's web UI at its proxy URL in a browser; the RunPod API key
   only manages pods and is never sent to the pod. Inside a pod the backend
   trusts its own `https://<pod id>-3900.proxy.runpod.net` origin (from RunPod's
   `RUNPOD_POD_ID`), because RunPod's proxy does not pass that origin through.
5. **Stop pod** stops billing (its volume is kept) and switches the app back to
   the local backend; **Start and connect** resumes it; **Terminate pod** deletes
   it with its pod volume. With **Stop the pod when the app quits** on (the
   default), quitting stops a running pod; the next start of the app starts it
   again when it was the app's backend.

![A running pod used as the app's backend](media/electron/runpod-connected.png)

## From the command line

The same pod can be driven from a source checkout with `make runpod-*`
(`scripts/runpod.mjs`, settings in the git-ignored `.env`: `RUNPOD_API_KEY`,
`RUNPOD_GPU`, `RUNPOD_IMAGE`, `RUNPOD_CLOUD`, `RUNPOD_DATA_CENTER`,
`RUNPOD_NETWORK_VOLUME`, `RUNPOD_VOLUME_SIZE`, `RUNPOD_DISK`, `HF_TOKEN`); it
prints the URL and key to enter under
[Remote backend](remote-gpu.md#3-in-the-app-point-at-the-remote).

## Good to know

RunPod's proxy closes a single request after 100 seconds; long jobs that poll
are unaffected. A stopped pod can come back without a free GPU on its machine;
terminate it and create a new one (on a network volume nothing is lost).

Voices live on the backend that made them, so voices saved locally are not on
the pod. To move one, use the **Export voice** button on its card under
**Saved voices** (a `.ovsvoice` bundle with the voice clip), connect to the
other backend, and use **Import voice** at the top of **Saved voices**.

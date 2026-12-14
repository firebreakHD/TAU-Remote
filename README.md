# TAU Remote

TAU Remote is a standalone Home Assistant add-on repository for the mobile TAU control panel. It is maintained and updated independently from TRC-AI. It contains no second AI engine or knowledge database; it connects to the TAU administration API exposed by an existing TRC-AI installation.

## Install in Home Assistant

1. Open **Settings → Add-ons → Add-on Store → ⋮ → Repositories**.
2. Add `https://github.com/firebreakHD/TAU-Remote`.
3. Reload the store and install **TAU Remote** from its own repository.
4. Configure the backend URL and the TRC-AI administrator token, then restart the add-on.

For TRC-AI DEV, the default backend URL is `http://addon_trc_ai_next:8099`. For Stable, use `http://addon_trc_ai:8099`. If the add-on network cannot resolve that address, set a reachable internal URL or trusted HTTPS reverse-proxy address.

Use the administrator token configured on the connected TRC-AI add-on. TAU Remote stores it in its own Supervisor configuration and forwards it only from the Remote server to TRC-AI. The token is not sent to the browser. Do not expose an unencrypted TRC-AI API to the public Internet.

## Independent updates

The Home Assistant repository source, add-on manifest, Docker image and release workflow live here, separately from TRC-AI. Updates are published from this repository's `main` branch. In Home Assistant, update **TAU Remote** from this repository independently of TRC-AI.

The add-on uses Home Assistant Ingress and does not expose a host port, mount HAOS paths, call the Supervisor API, or receive a Docker socket. Its only backend connection is to the configured TRC-AI URL.

## Functions and current limits

TAU Remote is a single screen with two hold controls: green **Belohnen** records a persistent administrator reward event; red **Bestrafen** starts a Reward-Wissen deletion immediately and requests another confirmed deletion every three seconds while held. Release, touch cancellation, leaving/hiding the page, lost focus, or offline state stops repeat scheduling and aborts active browser requests. Confirmed events animate the large triangle; the simulated loss response starts on press and can speak through browser speech synthesis. The red control only removes Reward-Wissen and cannot change protected memories or administrative permissions. An operation already executing on TRC-AI cannot be undone by a disconnect; the interface does not schedule another request after it is released.

The configured backend address `http://addon_trc_ai_next:8099` is an internal Home Assistant add-on network address. `addon_trc_ai_next` identifies the TRC-AI DEV container and `8099` is its internal listener port; it does not claim or use a host port and does not conflict with another add-on's port 8099. See [`tau_remote/DOCS.md`](tau_remote/DOCS.md) for the API contract and privacy details.

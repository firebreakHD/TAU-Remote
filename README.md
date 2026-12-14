# TAU Remote

TAU Remote is a standalone Home Assistant add-on repository for the mobile TAU control panel. It is maintained and updated independently from TRC-AI. It contains no second AI engine or knowledge database; it connects to the TAU administration API exposed by an existing TRC-AI installation.

## Install in Home Assistant

1. Open **Settings → Add-ons → Add-on Store → ⋮ → Repositories**.
2. Add `https://github.com/firebreakHD/TAU-Remote`.
3. Reload the store and install **TAU Remote** from its own repository.
4. Configure the backend URL and the TRC-AI administrator token, then restart the add-on.

For TRC-AI DEV, the default backend URL is `http://trc-ai-next.local.hass.io:8099`. For Stable, use `http://trc-ai.local.hass.io:8099`. These are Supervisor's internal app DNS names, not host-port mappings. A trusted HTTPS reverse-proxy address can also be configured.

Use the administrator token configured on the connected TRC-AI add-on. TAU Remote stores it in its own Supervisor configuration and forwards it only from the Remote server to TRC-AI. The token is not sent to the browser. Do not expose an unencrypted TRC-AI API to the public Internet.

## Independent updates

The Home Assistant repository source, add-on manifest, Docker image and release workflow live here, separately from TRC-AI. Updates are published from this repository's `main` branch. In Home Assistant, update **TAU Remote** from this repository independently of TRC-AI.

The add-on uses Home Assistant Ingress and does not expose a host port, mount HAOS paths, call the Supervisor API, or receive a Docker socket. Its only backend connection is to the configured TRC-AI URL.

## Functions and current limits

TAU Remote is a single screen with two hold controls: green **Belohnen** records a persistent administrator reward event; red **Bestrafen** starts a Reward-Wissen deletion immediately and requests another confirmed deletion every three seconds while held. Release, touch cancellation, leaving/hiding the page, lost focus, or offline state stops repeat scheduling and aborts active browser requests. Remote and the TRC-AI TAU page subscribe to the same authenticated live event stream, so a press on the phone updates the PC display. The triangles show an immediate simulated loss signal, temporary geometric gaps, stronger reactions for confirmed deletions, and reassembly after release. The red control only removes Reward-Wissen and cannot change protected memories or administrative permissions. An operation already executing on TRC-AI cannot be undone by a disconnect; the interface does not schedule another request after it is released.

For spoken reactions, configure an optional `tau_voice_script` in the TRC-AI DEV add-on options, for example `script.tau_spricht`. TRC-AI calls that Home Assistant script with a `message` variable. The script chooses the TTS entity (Piper or a configured Voice Incubator TTS entity) and one `media_player`; browser speech is disabled to prevent duplicate audio. If no script is configured, visual and text reactions still work on connected displays.

The DEV backend address is `http://trc-ai-next.local.hass.io:8099`; Stable uses `http://trc-ai.local.hass.io:8099`. Use the administrator token named `admin_token` in the matching TRC-AI add-on configuration. If TRC-AI's host-port mapping is set to `8091`, keep `8099` in this URL: `8091` is the host-facing port, while add-on-to-add-on traffic uses TRC-AI's internal port `8099`. See [`tau_remote/DOCS.md`](tau_remote/DOCS.md) for the API contract and privacy details.

# TAU Remote

TAU Remote is a standalone Home Assistant add-on repository for the mobile TAU control panel. It is maintained and updated independently from TRC-AI. It contains no second AI engine or knowledge database; it connects to the TAU administration API exposed by an existing TRC-AI installation.

## Install in Home Assistant

1. Open **Settings → Add-ons → Add-on Store → ⋮ → Repositories**.
2. Add `https://github.com/firebreakHD/TAU-Remote`.
3. Reload the store and install **TAU Remote** from its own repository.
4. Set `trc_ai_url: auto`, copy the matching TRC-AI `admin_token` into `trc_ai_admin_token`, then restart the add-on.

The default `auto` reads the installed app list through Supervisor’s read-only `/supervisor/info` endpoint and derives the complete internal DNS name, including the repository prefix. It prefers a single DEV installation, or uses Stable if DEV is absent. Multiple matching DEV installations require an explicit URL to avoid selecting another database. A complete internal HTTP URL or trusted HTTPS reverse-proxy address can also be configured. The old short default names use the same discovery process; custom URLs are retained.

Use the administrator token configured on the connected TRC-AI add-on. TAU Remote stores it in its own Supervisor configuration and forwards it only from the Remote server to TRC-AI. The token is not sent to the browser. Do not expose an unencrypted TRC-AI API to the public Internet.

## Independent updates

The Home Assistant repository source, add-on manifest, Docker image and release workflow live here, separately from TRC-AI. Updates are published from this repository's `main` branch. In Home Assistant, update **TAU Remote** from this repository independently of TRC-AI.

The add-on uses Home Assistant Ingress and the Supervisor’s `default` role for read-only service discovery. It does not expose a host port, mount HAOS paths, receive a Docker socket, or request the Supervisor’s manager/admin role. TRC-AI administration still uses the separate TRC-AI admin token.

## Functions and current limits

TAU Remote is a single screen with two controls. Green **Belohnen** records an administrator reward event and adds ten clearly labeled test knowledge entries, so red can be tried immediately. These entries are disposable examples, not real learned knowledge. Red **Bestrafen** starts a Reward-Wissen deletion immediately and requests another confirmed deletion every three seconds while held. Its lightly transparent orange outline traces the button edge from lower left, up and across, then down to lower right; the cycle restarts after each confirmed deletion. Release stops repeats while the already started initial press can complete; cancellation, leaving/hiding the page, lost focus, or offline state also abort active red-action browser requests. Remote and the TRC-AI TAU page subscribe to the same authenticated live event stream, so a press on the phone updates the PC display. The triangles show an immediate simulated loss signal, temporary geometric gaps, stronger reactions for confirmed deletions, and reassembly after release. The red control only removes Reward-Wissen and cannot change protected memories or administrative permissions. An operation already executing on TRC-AI cannot be undone by a disconnect; the interface does not schedule another request after it is released.

For spoken reactions, configure an optional `tau_voice_script` in the TRC-AI DEV add-on options, for example `script.tau_spricht`. TRC-AI calls that Home Assistant script with a `message` variable. The script chooses the TTS entity (Piper or a configured Voice Incubator TTS entity) and one `media_player`; browser speech is disabled to prevent duplicate audio. If no script is configured, visual and text reactions still work on connected displays.

If TRC-AI’s host-port mapping is set to `8091`, keep `trc_ai_url: auto`: internal add-on traffic uses the TRC listener on `8099` and needs no host-port mapping. This does not conflict with Nextcloud’s host port. Use TRC-AI DEV 0.5.20 or newer for the corrected deletion and live-event paths. See [`tau_remote/DOCS.md`](tau_remote/DOCS.md) for the API contract and privacy details.

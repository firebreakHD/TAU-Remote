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

- Show live TAU state, motivation, jobs, events and available resource measurements.
- Grant, search and delete Reward-Wissen through the TRC-AI API. Grant requires a press-and-hold. Holding a red delete control removes one entry after 3 seconds and one more every additional 3 seconds; releasing stops it. Each deletion records an audit reason.
- Animate the TAU triangle on newly received knowledge (green) and confirmed reward-memory deletion (red). These are simulated visual state signals, not claims of actual feelings. Red only deletes selected Reward-Wissen; it does not change protected memories or invent a points penalty.
- Pause or resume the stored autonomy flag, update the Dream Mode flag and cancel eligible jobs.
- Install as a responsive Home Assistant Ingress page and add it to an iPhone home screen as a PWA.

The backend currently does not implement a knowledge-budget grant, a punishment/point-deduction API or a running Dream worker. The Remote does not invent these controls or measurements. See [`tau_remote/DOCS.md`](tau_remote/DOCS.md) for the backend contract and privacy details.

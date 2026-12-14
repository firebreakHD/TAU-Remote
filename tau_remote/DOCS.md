# TAU Remote add-on

## Backend connection

Set `trc_ai_url: auto` to discover the installed TRC-AI app through the Supervisor’s read-only `/supervisor/info` endpoint. A single DEV installation is preferred; Stable is selected only when DEV is absent. If several matching DEV apps are installed, choose a complete explicit URL so the Remote cannot select another database. Explicit internal HTTP(S) or reverse-proxy URLs remain supported.

`trc_ai_admin_token` is the administrator token configured on that TRC-AI installation. It is read by the server from the Supervisor options file and is never placed in the HTML, JavaScript, or browser storage.

The proxy allows only the TAU state, knowledge, events, jobs, system status, cancellation, and presentation endpoints required by the interface. It streams the allow-listed TRC presentation events without buffering. Discovery uses only the Supervisor’s `default` role and a fixed GET `/supervisor/info` request; no Supervisor endpoint is exposed through the browser proxy. The Supervisor token is never forwarded to TRC-AI. The app does not expose a host port, mount host paths, follow upstream redirects, or access Docker.

## Data and privacy

TAU Remote stores no independent chat history, memory, or knowledge database. It forwards authorized requests to the configured TRC-AI backend. For now, the green button writes one persistent reward event and adds ten clearly labeled `testwissen` entries through the TRC knowledge API. These are disposable test data; the green action does not yet acquire real knowledge. The red button starts a Reward-Wissen deletion immediately; further confirmed deletions are requested no sooner than three seconds apart while it remains held. Ordinary release clears the repeat timer and allows the already started first press to complete, so a quick tap works. Touch cancellation, hiding/leaving the page, losing focus, or going offline also abort active red-action browser requests. Every deletion that reaches TRC-AI must be confirmed by its response; TRC-AI writes an audit reason and retains deletion tombstones.

A request already received and executing on TRC-AI cannot be rolled back by a browser disconnect. TAU Remote does not enqueue a delayed deletion: each repeat starts only while the hold is active. Release cancels further repeats; cancellation also aborts active browser requests. If a network failure races an already received deletion, its result can be uncertain until checked in the TRC-AI event log.

The initial press, confirmed deletions, recovery, reward, and knowledge receipt can be sent to a configured TRC-AI `tau_voice_script` as its `message` variable. The HA script owns TTS selection and speaker targeting; no browser speech or LLM call is used for these reactions. Without a configured script, live visual and text updates still work on Remote and the TRC TAU page.

Supervisor generates the full app ID as `<repository-hash>_<configured-slug>` and replaces underscores with hyphens for the hostname under `local.hass.io`. The repository prefix is required: the earlier short names `trc-ai-next.local.hass.io` and `trc-ai.local.hass.io` were incomplete. Automatic discovery derives the actual hostname from the installed ID and also handles these old defaults. To configure a URL manually, use the complete ID shown in the app page’s address, replace underscores with hyphens, and append `.local.hass.io:8099` with the `http://` scheme. The repository hash is different for different branch URLs.

If TRC-AI’s optional host-port mapping is `8091`, leave `trc_ai_url: auto`; internal traffic still uses the TRC listener on `8099`. No TRC host-port mapping is necessary for Remote. The startup status checks the actual TRC-AI `system/status` endpoint: connection, DNS, Supervisor discovery, token, URL, and API errors have distinct messages. `trc_ai_admin_token` must match `admin_token` in the selected TRC-AI app. Use TRC-AI DEV 0.5.20 or newer for corrected deletion and live-event paths.

Use an authenticated Home Assistant ingress session. If Home Assistant is accessed remotely, use its normal HTTPS configuration. Do not publish the TRC-AI API over plain HTTP to the public Internet.

The number in the connected status is currently TRC's backend API/package version (`0.7.0`), not the separate DEV add-on release number. Read the installed add-on version (for example `0.5.20`) on the Home Assistant app information page.

## Backend features not implemented yet

The current TRC-AI backend does not provide a knowledge-budget grant, point deduction/punishment API, or a running Dream worker. TAU Remote does not present these as working controls. Missing resource measurements remain missing instead of being shown as healthy.


## Supervisor reference and test limits

The discovery contract follows [Supervisor v1 info](https://github.com/home-assistant/supervisor/blob/main/supervisor/api/supervisor.py), [default role permissions](https://github.com/home-assistant/supervisor/blob/main/supervisor/api/middleware/security.py), [app ID construction](https://github.com/home-assistant/supervisor/blob/main/supervisor/store/data.py), and [hostname generation](https://github.com/home-assistant/supervisor/blob/main/supervisor/apps/model.py). The nine discovery tests use an isolated HTTP fixture with the actual response structure. The combined Remote/TRC test uses a real PostgreSQL backend and emulated Ingress prefixes; the actual Fujitsu/Supervisor/DNS and voice script remain on-site checks.

For an on-site deletion check, press green once to create ten disposable Reward-Wissen entries. Open **TRC-AI DEV → TAU** on the PC and Remote on the phone. Verify one confirmed deletion on initial red press, another after three seconds (`2×`), synchronized loss/text on the PC, recovery on release, and no further deletion after the next three-second boundary. Repeat with touch cancellation or a closed Remote tab, then check the confirmed event log and an ordinary protected personal memory. With no deletable entries, the Remote reports that no Reward-Wissen is available.

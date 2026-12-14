# TAU Remote add-on

## Backend connection

`trc_ai_url` is the HTTP(S) base URL of the existing TRC-AI API. The default targets TRC-AI DEV (`http://trc-ai-next.local.hass.io:8099`). Set `http://trc-ai.local.hass.io:8099` for the Stable app, or use an internal/reverse-proxy address reachable from the Remote container. Enter the URL without a backslash; if a copied value contains an escaped scheme, this release normalizes it automatically.

`trc_ai_admin_token` is the administrator token configured on that TRC-AI installation. It is read by the server from the Supervisor options file and is never placed in the HTML, JavaScript, or browser storage.

The proxy allows only the TAU state, knowledge, events, jobs, system status, cancellation, and presentation endpoints required by the interface. It streams the allow-listed TRC presentation events without buffering and does not proxy arbitrary URLs, follow upstream redirects, expose a host port, mount host paths, use the Supervisor API, or access Docker.

## Data and privacy

TAU Remote stores no independent chat history, memory, or knowledge database. It forwards authorized requests to the configured TRC-AI backend. Its green hold button writes one persistent administrator reward event. The red button starts a Reward-Wissen deletion immediately; further confirmed deletions are requested no sooner than three seconds apart while it remains held. Releasing, canceling touch, hiding/leaving the page, losing focus, or going offline clears the repeat timer and aborts active browser requests. Every deletion that reaches TRC-AI must be confirmed by its response; TRC-AI writes an audit reason and retains deletion tombstones.

A request already received and executing on TRC-AI cannot be rolled back by a browser disconnect. TAU Remote does not enqueue a delayed deletion: it sends each request only while the hold is active, and aborts any in-flight browser request on stop. If a network failure races an already received deletion, its result can be uncertain until checked in the TRC-AI event log.

The initial press, confirmed deletions, recovery, reward, and knowledge receipt can be sent to a configured TRC-AI `tau_voice_script` as its `message` variable. The HA script owns TTS selection and speaker targeting; no browser speech or LLM call is used for these reactions. Without a configured script, live visual and text updates still work on Remote and the TRC TAU page.

Supervisor assigns app DNS from the app slug, replacing underscores with hyphens, under `local.hass.io`; see [Supervisor app DNS](https://github.com/home-assistant/supervisor/blob/main/supervisor/apps/app.py) and [the network suffix](https://github.com/home-assistant/supervisor/blob/main/supervisor/const.py). The DEV URL is therefore `http://trc-ai-next.local.hass.io:8099`, and Stable is `http://trc-ai.local.hass.io:8099`. Port `8099` is the app's internal listener port, not a HAOS host-port mapping. An existing Remote configured with the older `addon_trc_ai_next` or `addon_trc_ai` default is migrated automatically at startup; a custom URL is kept.

If TRC-AI's optional host-port mapping is set to `8091`, leave `8099` in `trc_ai_url`: Remote-to-TRC traffic uses the internal app DNS and the TRC container listener. The host mapping affects direct clients connecting to the HAOS machine, not this add-on-to-add-on request. The Remote start status checks TRC-AI's actual `system/status` endpoint: only a network/DNS/port failure is described as unreachable; token, URL, and API errors have separate messages. Confirm the Remote `trc_ai_admin_token` exactly matches `admin_token` in the selected TRC-AI add-on's options.

Use an authenticated Home Assistant ingress session. If Home Assistant is accessed remotely, use its normal HTTPS configuration. Do not publish the TRC-AI API over plain HTTP to the public Internet.

## Backend features not implemented yet

The current TRC-AI backend does not provide a knowledge-budget grant, point deduction/punishment API, or a running Dream worker. TAU Remote does not present these as working controls. Missing resource measurements remain missing instead of being shown as healthy.

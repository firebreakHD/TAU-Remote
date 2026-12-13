# TAU Remote add-on

## Backend connection

`trc_ai_url` is the HTTP(S) base URL of the existing TRC-AI API. The default targets TRC-AI DEV (`http://addon_trc_ai_next:8099`). Set `http://addon_trc_ai:8099` for the Stable add-on, or use an internal/reverse-proxy address reachable from the Remote container.

`trc_ai_admin_token` is the administrator token configured on that TRC-AI installation. It is read by the server from the Supervisor options file and is never placed in the HTML, JavaScript, or browser storage.

The proxy allows only the TAU state, knowledge, events, jobs, system status and cancellation endpoints required by the interface. It does not proxy arbitrary URLs, follow upstream redirects, expose a host port, mount host paths, use the Supervisor API, or access Docker.

## Data and privacy

TAU Remote stores no independent chat history, memory, or knowledge database. It forwards authorized requests to the configured TRC-AI backend. Reward-knowledge deletion requires a 3-second press-and-hold for each entry, stops on release, and records an audit reason; TRC-AI remains responsible for deletion and restore tombstones.

Use an authenticated Home Assistant ingress session. If Home Assistant is accessed remotely, use its normal HTTPS configuration. Do not publish the TRC-AI API over plain HTTP to the public Internet.

## Backend features not implemented yet

The current TRC-AI backend does not provide a knowledge-budget grant, point deduction/punishment API, or a running Dream worker. TAU Remote does not present these as working controls. Missing resource measurements remain missing instead of being shown as healthy.

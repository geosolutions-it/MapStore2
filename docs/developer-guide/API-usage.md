# MapStore API usage

You can embed MapStore in a host application and interact with it via its [JavaScript API](https://mapstore.geosolutionsgroup.com/mapstore/docs/api/jsapi) (`ms2-api.js`).

## Using Share -> Embed

1. Create and save a map using the standard MapStore installation.
2. Go to **Share -> Embed** and copy the HTML snippet under **Using APIs**.
3. Paste the snippet into your application page.

The map will load inside your application.

> **Notes:**
>
> - **Google Maps background**: Provide your own API key by adding `&key=YOUR_API_KEY` to the Google Maps `<script>` `src` attribute in the copied snippet.
> - **Protected maps & cross-origin pages**: The generated `fetch(...)` call fetches the map configuration without authentication headers, so it works out of the box for public maps (with CORS enabled for cross-origin hosts). For protected maps or external hosts needing MapStore's proxy, attach auth headers to `fetch(...)` and configure `securityToken`, `localConfig.requestsConfigurationRules`, and `localConfig.proxyUrl`.

## Quick Start

### Example

```html
<style>
    #container { height: 600px; --ms-primary: #0a6e8a; }
</style>
<div id="container"></div>
<script>
    window.addEventListener('mapstore:ready', () => {
        const instance = MapStore2.create('container', {
            resourceType: 'map',
            resourceConfig: mapConfigJson,
            regGeoserverRule: /\/geoserver\//,
            localConfig: {
                proxyUrl: '/proxy/?url=',
                requestsConfigurationRules: [{
                    urlPattern: '^https://maps\\.example\\.com/geoserver/',
                    headers: { Authorization: 'Bearer ${securityToken}' }
                }],
                plugins: [{ name: 'Map' }, { name: 'Identify' }, { name: 'MyExtension' }]
            },
            securityToken: '<token>',
            extensions: {
                MyExtension: {
                    bundle: 'https://cdn.example.com/my-extension/index.js',
                    translations: 'https://cdn.example.com/my-extension/translations'
                }
            }
        });

        instance.onAction('CHANGE_MAP_VIEW', (action) => console.log(action.zoom));
        instance.onStateChange((map) => console.log(map?.zoom), (state) => state.map?.present);

        instance.ready.then(() => {
            instance.triggerAction({ type: 'ZOOM_TO_EXTENT', extent: [-180, -90, 180, 90], crs: 'EPSG:4326' });
        });
    });
</script>
<script defer src="https://cdn.example.com/mapstore/dist/ms2-api.js"></script>
```

## Options (`MapStore2.create(container, options)`)

- `resourceType` (`'map'` default): Embedded resource type (`'map'` currently supported).
- `resourceConfig`: Resource configuration JSON object fetched by the host.
- `localConfig`: In-memory configuration (`proxyUrl`, `requestsConfigurationRules`, `plugins`, `translationsPath`, `originalUrl`, `projectionDefs`, etc.). Defaults `translationsPath` relative to `ms2-api.js`. Printing activates automatically when `Print` is included in `plugins`.
- `securityToken`: Initial token resolved for `${securityToken}` placeholders in `requestsConfigurationRules`.
- `regGeoserverRule`: Custom `RegExp` for GeoServer detection (process-global).
- `extensions`: In-memory registry `{ [name]: { bundle, translations } }` loaded before `ready` without an `extensions.json` fetch.
- `loadVersion`: Optional `boolean | string` opt-in for `version.txt` fetch.
- `startAction`: Action type that resolves `ready` (default `MAP_CONFIG_LOADED`).

## Instance Methods

- `ready`: `Promise` resolved when resource loading completes and buffered actions flush.
- `getState()`: Returns current Redux state with tokens and rule headers masked (`***`).
- `triggerAction(action)`: Dispatches an action to the instance store (buffered until `ready`).
- `onAction(type, listener)` / `offAction(type, listener)`: Listen to actions (`'*'` receives all actions; filter high-volume events like `MOUSE_MOVE` and `CHANGE_MAP_VIEW` for analytics). Host listener errors are caught and logged.
- `onStateChange(listener, selector)` / `offStateChange(listener)`: Subscribe/unsubscribe to masked state slices.
- `setSecurityToken(token)` / `setRequestsConfigurationRules(rules)`: Update auth token or request rules at runtime.
- `destroy()`: Unmounts React root, stops action buffers/subscriptions, clears tokens/rules, and cleans up persisted store entries.

## Lifecycle & Styling

- Only one `MapStore2` instance may exist per page at a time, call `instance.destroy()` before creating another.
- Style by overriding `--ms-*` CSS custom properties on `#container` (e.g. `#container { --ms-primary: #0a6e8a; }`).
- Dock/portal-based plugins (e.g. TOC layer settings, Identify) may depend on host layout constraints. Admin/full-app plugins (`ContextCreator`, `Manager`, `RulesDataGrid`, `RulesEditor`, `RulesManagerFooter`, `UserExtensions`, `Login`, `Cookie`) are unsupported in the embedded JS API.

## Startup Assets & Network Requests

By default, MapStore resolves static assets relative to the `ms2-api.js` script URL (`scriptPath` is the `ms2-api.js` directory such as `.../dist`, and `basePath` is `scriptPath` with any trailing `/dist` removed). Set `window.MAPSTORE_PUBLIC_PATH` before loading `ms2-api.js` to override `scriptPath` (for example on a custom CDN):

- **Plugin chunks**: Lazy-loaded from `<scriptPath>/` via Webpack public path.
- **Theme stylesheet**: Loaded from `<scriptPath>/themes/default.css`.
- **Translations**: Loaded from `localConfig.translationsPath`, or `<basePath>/translations` by default.
- **Cesium workers & assets**: Loaded from `<scriptPath>/cesium/` (overridable via `window.CESIUM_BASE_URL` before loading).
- **Optional requests**: Print capabilities (`localConfig.printUrl`) are fetched only when the `Print` plugin is configured, and `<basePath>/version.txt` is fetched only when `loadVersion` is enabled.

## Security Considerations

- `resourceConfig`, `localConfig`, and `extensions` must come from trusted sources (extension bundles execute with full access to the instance and token).
- Serve `ms2-api.js` with Subresource Integrity (SRI) and configure Content-Security-Policy (CSP) for API, chunk, and extension origins.
- Always use host-anchored `urlPattern` values (e.g. `^https://maps\\.example\\.com/geoserver/`) and prefer HTTP header rules over `authkey` query parameters.
- Tokens and rule `headers` are masked in `getState()`, `onStateChange`, and `onAction`. `triggerAction` still forwards any dispatched action directly to the store.

## Headless Store Bridge

Applications that manage their own MapStore Redux store can reuse the same instance bridge without DOM mounting:

```javascript
import { createApiBridge } from '@mapstore/framework/jsapi/createApiBridge';

const api = createApiBridge();
api.attach(store);
api.onAction('SHOW_NOTIFICATION', handleNotification);
```

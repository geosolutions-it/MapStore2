/*
 * Copyright 2016, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import React from 'react';
import ReactDOM from 'react-dom';
import { connect } from 'react-redux';

import { configureMap, MAP_CONFIG_LOADED } from '../actions/config';
import { logout, refreshSuccess, updateRequestsRules } from '../actions/security';
import { loadVersion } from '../actions/version';
import StandardApp from '../components/app/StandardApp';
import StandardContainerComponent from '../components/app/StandardContainer';
import withExtensions from '../components/app/withExtensions';
import defaultConfig from '../configs/config.json';
import defaultLocalConfig from '../configs/localConfig.json';
import Embedded from '../containers/Embedded';
import { updateActiveDockEpic, updateMapLayoutEpic } from '../epics/maplayout';
import { loadRequestsRulesFromConfigEpic, refreshLayersOnRulesUpdateEpic } from '../epics/security';
import maplayout from '../reducers/maplayout';
import security from '../reducers/security';
import version from '../reducers/version';
import { loadAfterThemeSelector } from '../selectors/config';
import { versionSelector } from '../selectors/version';
import { standardEpics, standardReducers, standardRootReducerFunc } from '../stores/defaultOptions';
import StandardStore from '../stores/StandardStore';
import ConfigUtils from '../utils/ConfigUtils';
import { REG_GEOSERVER_RULE, setRegGeoserverRule } from '../utils/LayersUtils';
import { normalizeName } from '../utils/PluginsUtils';
import { removeStore } from '../utils/StateUtils';
import { createApiBridge } from './createApiBridge';

const defaultPlugins = {
    mobile: defaultLocalConfig.plugins.embedded,
    desktop: defaultLocalConfig.plugins.embedded
};

const EMBEDDED_INITIAL_STATE = {
    defaultState: {
        controls: {
            help: { enabled: false },
            print: { enabled: false },
            toolbar: { active: null, expanded: false },
            drawer: { enabled: false, menu: '1' }
        },
        mapInfo: { enabled: true, infoFormat: 'text/html' }
    },
    mobile: {}
};

// Extensible resource handler table; additional resourceType entries (e.g. dashboard, geostory) can be registered later.
const RESOURCE_TYPES = {
    map: {
        readyAction: MAP_CONFIG_LOADED,
        getInitialActions: (options) => [
            configureMap.bind(null, options.resourceConfig || defaultConfig)
        ]
    }
};

let activeInstance = false;

const resolvePluginLists = (plugins) => {
    if (Array.isArray(plugins)) {
        return { mobile: plugins, desktop: plugins };
    }
    if (plugins?.embedded && !plugins.desktop && !plugins.mobile) {
        return { mobile: plugins.embedded, desktop: plugins.embedded };
    }
    return plugins || defaultPlugins;
};

const hasPluginNamed = (pluginsConfig, targetName) => {
    const normalizedTarget = normalizeName(targetName);
    const resolved = resolvePluginLists(pluginsConfig);
    return [resolved.desktop, resolved.mobile].some(
        (list) => Array.isArray(list) && list.some((p) => normalizeName(typeof p === 'string' ? p : p?.name) === normalizedTarget)
    );
};

/**
 * MapStore2 JavaScript API. Allows embedding a MapStore2 instance into
 * a standard HTML page.
 *
 * ATTENTION: Only one MapStore2 instance may exist per page at a time; call `instance.destroy()` before creating another.
 * A number of MapStore2 plugins (e.g. TOC layer settings, Identify) use `react-dock`, whose panels assume the full window
 * and may depend on host layout constraints.
 * @class
 */
const MapStore2 = {
    /**
     * Instantiates and renders a MapStore2 instance inside the given container.
     *
     * Notes:
     * - Theme by overriding `--ms-*` CSS variables on `#<container>`.
     * - Admin/full-app plugins (`ContextCreator`, `Manager`, `RulesDataGrid`, `RulesEditor`, `RulesManagerFooter`, `UserExtensions`, `Login`, `Cookie`) are unsupported in the embedded JS API.
     * - Printing activates automatically when the `Print` plugin is included in `localConfig.plugins`.
     * - `onAction('*')` receives all Redux actions; filter high-volume interaction actions (e.g. `MOUSE_MOVE`, `CHANGE_MAP_VIEW`) in analytics handlers.
     * - Tokens and rule headers are masked (`***`) in `getState()`, `onStateChange`, and `onAction`; `triggerAction` dispatches any action directly to the store.
     *
     * @memberof MapStore2
     * @static
     * @param {string|HTMLElement} container DOM element or element id where MapStore2 will render
     * @param {object} [options] configuration options
     * @param {string} [options.resourceType='map'] resource type to embed (currently `'map'`)
     * @param {object} [options.resourceConfig] resource configuration object (e.g. MapStore map config JSON)
     * @param {object} [options.localConfig] in-memory application config (`proxyUrl`, `requestsConfigurationRules`, `plugins`, `translationsPath`, `originalUrl`, `projectionDefs`, etc.)
     * @param {string} [options.securityToken] initial bearer/auth token used for `${securityToken}` rule placeholders
     * @param {RegExp} [options.regGeoserverRule] custom regex to detect GeoServer URLs
     * @param {object} [options.extensions] in-memory extensions registry `{ [name]: { bundle, translations } }`
     * @param {boolean|string} [options.loadVersion] opt-in version fetch (boolean or URL string)
     * @param {string} [options.startAction] action type that resolves `ready` (default `MAP_CONFIG_LOADED`)
     * @param {object} [plugins] internal plugins definition bound by entry point
     * @param {object} [component] optional page component (defaults to MapStore2 Embedded page)
     * @param {object} [defaults] internal bundle-resolved default paths (`basePath`, `themePath`, `translationsPath`, `versionUrl`)
     * @returns {object} instance handle (`ready`, `getState`, `triggerAction`, `onAction`, `offAction`, `onStateChange`, `offStateChange`, `setSecurityToken`, `setRequestsConfigurationRules`, `destroy`)
     * @example
     * const instance = MapStore2.create('container', {
     *     resourceConfig: mapConfigJson,
     *     localConfig: {
     *         proxyUrl: '/proxy/?url=',
     *         plugins: [{ name: 'Map' }, { name: 'Identify' }]
     *     }
     * });
     * instance.ready.then(() => instance.triggerAction({ type: 'ZOOM_TO_EXTENT', extent, crs: 'EPSG:4326' }));
     */
    create(container, options = {}, plugins, component, defaults = {}) {
        if (activeInstance) {
            throw new Error('A MapStore2 instance is already active. Call destroy() before creating another.');
        }

        const resourceType = options.resourceType ?? 'map';
        const resourceHandler = RESOURCE_TYPES[resourceType];
        if (!resourceHandler) {
            throw new Error(`Unsupported resourceType "${resourceType}". Supported types: ${Object.keys(RESOURCE_TYPES).join(', ')}`);
        }

        const domElement = typeof container === 'string' ? document.getElementById(container) : container;
        if (!domElement) {
            throw new Error(`MapStore2 container not found: ${container}`);
        }

        if (options.regGeoserverRule) {
            setRegGeoserverRule(options.regGeoserverRule);
        }

        // Disable external localConfig.json fetch. Configuration is supplied in-memory via options.localConfig
        ConfigUtils.setLocalConfigurationFile('');

        const userLocalConfig = options.localConfig && typeof options.localConfig === 'object' ? options.localConfig : {};
        const rawPlugins = userLocalConfig.plugins;
        const appLocalConfig = { ...userLocalConfig };
        delete appLocalConfig.initialState;
        delete appLocalConfig.plugins;

        const hasExtensions = !!(options.extensions && typeof options.extensions === 'object' && Object.keys(options.extensions).length);

        // Snapshot overwritten global ConfigUtils keys so destroy() and error cleanup restore prior host state
        const prevConfigProps = {};
        const setTrackedConfigProp = (key, value) => {
            if (!(key in prevConfigProps)) {
                prevConfigProps[key] = ConfigUtils.getConfigProp(key);
            }
            ConfigUtils.setConfigProp(key, value);
        };

        if (hasExtensions) {
            prevConfigProps.translationsPath = ConfigUtils.getConfigProp('translationsPath');
        }
        if (!appLocalConfig.translationsPath && defaults.translationsPath) {
            setTrackedConfigProp('translationsPath', defaults.translationsPath);
        }
        Object.keys(appLocalConfig).forEach((key) => {
            if (appLocalConfig[key] !== undefined) {
                setTrackedConfigProp(key, appLocalConfig[key]);
            }
        });

        const targetPlugins = resolvePluginLists(rawPlugins || defaultPlugins);
        const printingEnabled = hasPluginNamed(targetPlugins, 'Print');

        const StandardContainer = connect((state) => ({
            locale: state.locale || {},
            componentConfig: {
                component: component || Embedded,
                config: { pluginsConfig: targetPlugins }
            },
            version: versionSelector(state) || 'no-version',
            loadAfterTheme: loadAfterThemeSelector(state)
        }))(StandardContainerComponent);

        // Partially apply store options. StandardApp invokes appStore(pluginsReducers, storeOpts)
        const appStore = StandardStore.bind(null, {
            initialState: EMBEDDED_INITIAL_STATE,
            appReducers: {
                security,
                version,
                maplayout,
                ...standardReducers
            },
            appEpics: {
                loadRequestsRulesFromConfigEpic,
                refreshLayersOnRulesUpdateEpic,
                updateMapLayoutEpic,
                updateActiveDockEpic,
                ...standardEpics
            },
            rootReducerFunc: standardRootReducerFunc
        });

        const initialActions = [
            ...(options.securityToken ? [refreshSuccess.bind(null, { access_token: options.securityToken })] : []),
            ...resourceHandler.getInitialActions(options),
            ...(options.loadVersion
                ? [loadVersion.bind(null, typeof options.loadVersion === 'string' ? options.loadVersion : defaults.versionUrl)]
                : [])
        ];

        const readyAction = options.startAction || resourceHandler.readyAction;
        const bridge = createApiBridge({ readyAction });
        let instanceStore = null;
        const onStoreInit = (s) => {
            instanceStore = s;
            bridge.attach(s);
        };

        // Scope theme prefix class to container element when an id is available, otherwise theme falls back to document.body
        const containerSelector = typeof container === 'string'
            ? '#' + container
            : (domElement.id ? '#' + domElement.id : '');
        const themeCfg = {
            ...(containerSelector ? { prefixContainer: containerSelector } : {}),
            ...(defaults.themePath ? { path: defaults.themePath } : {})
        };

        // Only wrap with withExtensions when options.extensions is provided
        const App = hasExtensions ? withExtensions(StandardApp) : StandardApp;

        // Restore global ConfigUtils properties and GeoServer URL regex on destroy() or failed render
        const cleanupGlobals = () => {
            Object.keys(prevConfigProps).forEach((key) => {
                if (prevConfigProps[key] === undefined) {
                    ConfigUtils.removeConfigProp(key);
                } else {
                    ConfigUtils.setConfigProp(key, prevConfigProps[key]);
                }
            });
            if (options.regGeoserverRule) {
                setRegGeoserverRule(REG_GEOSERVER_RULE);
            }
        };

        activeInstance = true;
        try {
            ReactDOM.render(
                <App
                    appStore={appStore}
                    pluginsDef={plugins || { plugins: {}, requires: {} }}
                    initialActions={initialActions}
                    appComponent={StandardContainer}
                    extensions={options.extensions}
                    extensionsFolder={defaults.basePath}
                    enableExtensions={hasExtensions}
                    storeOpts={{ notify: true, noRouter: true }}
                    onStoreInit={onStoreInit}
                    themeCfg={themeCfg}
                    printingEnabled={printingEnabled}
                    className="fill"
                />,
                domElement
            );
        } catch (e) {
            cleanupGlobals();
            activeInstance = false;
            throw e;
        }

        let destroyed = false;
        return {
            ready: bridge.ready,
            getState: bridge.getState,
            triggerAction: bridge.triggerAction,
            onAction: bridge.onAction,
            offAction: bridge.offAction,
            onStateChange: bridge.onStateChange,
            offStateChange: bridge.offStateChange,
            setSecurityToken: bridge.setSecurityToken,
            setRequestsConfigurationRules: bridge.setRequestsConfigurationRules,
            destroy: () => {
                if (destroyed) {
                    return;
                }
                destroyed = true;
                bridge.destroy();
                ReactDOM.unmountComponentAtNode(domElement);
                if (instanceStore) {
                    // After unmount, so the rules update doesn't refresh layers
                    instanceStore.dispatch(logout(null));
                    instanceStore.dispatch(updateRequestsRules([]));
                }
                removeStore();
                cleanupGlobals();
                instanceStore = null;
                activeInstance = false;
            }
        };
    }
};

export default MapStore2;

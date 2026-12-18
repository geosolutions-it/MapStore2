/*
 * Copyright 2020, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import React, { Component } from 'react';
import PropTypes from 'prop-types';
import { loadLocale } from '../../actions/locale';
import castArray from 'lodash/castArray';
import isEqual from 'lodash/isEqual';
import uniq from 'lodash/uniq';
import axios from '../../libs/ajax';
import ConfigUtils from '../../utils/ConfigUtils';
import PluginsUtils from '../../utils/PluginsUtils';
import { LOAD_EXTENSIONS, PLUGIN_UNINSTALLED } from '../../actions/contextcreator';
import {reducersLoaded} from "../../actions/storemanager";

/**
 * This HOC adds to StandardApp (or whatever customization) the
 * possibility to dynamically load extensions. For more info see
 * MapStore developer documentation about extensions.
 * @param {Component} AppComponent the App component
 * @returns the App component that loads the extensions. The new component accepts the additional prop `enableExtensions` that can be set to `false` if need to disable this loading.
 */
function withExtensions(AppComponent) {

    /**
     * Wrapper component that loads extension plugins and merges them into `pluginsDef`.
     * @prop {object} [pluginsDef={ plugins: {}, requires: {} }] base plugins definition
     * @prop {boolean} [enableExtensions=true] enables/disables dynamic extension loading
     * @prop {object} [extensions] in-memory extensions registry `{ [name]: { bundle, translations } }`
     * @prop {string} [extensionsFolder] base path prepended to relative extension assets
     * @prop {function} [onInit] optional init callback invoked after extensions load
     */
    class WithExtensions extends Component {

        static propTypes = {
            pluginsDef: PropTypes.object,
            enableExtensions: PropTypes.bool,
            extensions: PropTypes.object,
            extensionsFolder: PropTypes.string,
            onInit: PropTypes.func
        };

        static defaultProps = {
            pluginsDef: { plugins: {}, requires: {} },
            enableExtensions: true
        };

        state = {
            pluginsRegistry: {},
            removedPlugins: []
        };

        componentWillUnmount() {
            // Prevent async extension callbacks from updating state or continuing init after unmount
            this._unmounted = true;
        }

        shouldComponentUpdate(nextProps, nextState) {
            if (!isEqual(this.state.pluginsRegistry, nextState.pluginsRegistry)) {
                return true;
            }
            if (!isEqual(this.props.pluginsDef, nextProps.pluginsDef)) {
                return true;
            }
            return false;
        }

        /**
         * Updates the internal list of dynamically loaded extensions.
         * Also takes care of properly enabling the related assets (e.g. new translations paths)         * @param {*} plugins
         *
         * @param {object} plugins extensions definition object
         * @param {array} translations list of extensions related translations paths
         * @param {*} store application redux store, used to dispatch reloading localized messages if needed
         */
        onPluginsLoaded = (plugins, translations, store) => {
            // Skip setState/loadLocale if unmounted before async loadExtensions (e.g. LOAD_EXTENSIONS) completes
            if (this._unmounted) {
                return;
            }
            this.setState({
                pluginsRegistry: plugins
            });
            if (translations.length > 0) {
                // remove any duplicate paths
                const translationsPath = uniq([...castArray(ConfigUtils.getConfigProp("translationsPath")), ...translations.map(this.getAssetPath)]);
                ConfigUtils.setConfigProp("translationsPath", translationsPath);
            }
            const locale =  ConfigUtils.getConfigProp('locale');
            store.dispatch(loadLocale(null, locale));
        };

        onInit = (store, afterInit, config) => {
            const extensionsSource = () => this.props.extensions || ConfigUtils.getConfigProp('extensionsRegistry');
            if (store.addActionListener) {
                store.addActionListener((action) => {
                    if (action.type === LOAD_EXTENSIONS) {
                        this.loadExtensions(
                            extensionsSource(),
                            (plugins, translations) => this.onPluginsLoaded(plugins, translations, store),
                            store
                        );
                    }
                    if (action.type === PLUGIN_UNINSTALLED) {
                        this.removeExtension(action.plugin, action.cfg?.translations);
                    }
                });
            }
            this.loadExtensions(extensionsSource(), (plugins, translations) => {
                // Skip onPluginsLoaded and afterInit if unmounted while initial extensions loaded
                if (this._unmounted) {
                    return;
                }
                this.onPluginsLoaded(plugins, translations, store);
                if (this.props.onInit) {
                    this.props.onInit(store, afterInit, config);
                } else {
                    afterInit(config);
                }
            }, store);
        };

        getAssetPath = (asset) => {
            // Skip prefixing for absolute, protocol-relative, root-relative, or explicit ./ ../ paths
            if (!asset || /^(https?:)?\/\/|^\/|^\.\.?\//i.test(asset)) {
                return asset;
            }
            const folder = this.props.extensionsFolder ?? ConfigUtils.getConfigProp("extensionsFolder") ?? "";
            return folder + asset;
        };

        render() {
            const { plugins, requires } = this.props.pluginsDef;
            const pluginsDef = {
                plugins: {...plugins, ...this.filterRemoved(this.state.pluginsRegistry, this.state.removedPlugins)},
                requires
            };
            return (
                <AppComponent
                    {...this.props}
                    pluginsDef={pluginsDef}
                    onInit={this.onInit}
                />);
        }

        /**
         * Removes the given extension from configuration, taking
         * care of the related assets too.
         *
         * @param {string} name of the plugin to be removed
         * @param {*} translations translations path used by the extension, if any
         */
        removeExtension = (plugin, translations) => {
            this.setState({
                removedPlugins: [...this.state.removedPlugins, plugin + "Plugin"] // TODO: check
            });
            if (translations) {
                // remove extension's translation paths from the actual list
                const translationsPath = ConfigUtils.getConfigProp("translationsPath");
                ConfigUtils.setConfigProp("translationsPath",
                    castArray(translationsPath).filter(p => p !== this.getAssetPath(translations)));
            }
            // remove the script element associated with the plugin, if it exists
            const script = document.querySelector(`script[src^="${this.getAssetPath(plugin)}/index.js"]`);
            script && script.remove();
        };

        filterRemoved = (registry, removed) => {
            return Object.keys(registry).reduce((acc, p) => {
                if (removed.indexOf(p) !== -1) {
                    return acc;
                }
                return {
                    ...acc,
                    [p]: registry[p]
                };
            }, {});
        };

        loadExtensions = (pathOrRegistry, callback, store) => {
            if (this.props.enableExtensions && pathOrRegistry) {
                let reducersList = [];
                const loadRegistry = typeof pathOrRegistry === 'object'
                    ? Promise.resolve(pathOrRegistry)
                    : axios.get(pathOrRegistry).then((response) => response.data);
                return loadRegistry.then((plugins) => {
                    return Promise.all(Object.keys(plugins || {}).map((pluginName) => {
                        const bundlePath = this.getAssetPath(plugins[pluginName].bundle);
                        return PluginsUtils.loadPlugin(bundlePath, pluginName).then((loaded) => {
                            const impl = loaded.plugin?.default ?? loaded.plugin;

                            if (impl?.isModulePlugin) {
                                return { plugin: {[pluginName + 'Plugin']: impl}, translations: plugins[pluginName].translations || ""};
                            }

                            Object.keys(impl?.reducers ?? {}).forEach((name) => {
                                store.storeManager.addReducer(name, impl.reducers[name]);
                                reducersList.push(name);
                            });
                            store.storeManager.addEpics(impl.name, impl?.epics ?? {});
                            store.storeManager.unmuteEpics(impl.name);
                            const pluginDef = {
                                [pluginName + "Plugin"]: {
                                    [pluginName + "Plugin"]: {
                                        loadPlugin: (resolve) => {
                                            resolve(impl);
                                        }
                                    }
                                }
                            };
                            return { plugin: pluginDef, translations: plugins[pluginName].translations || "" };
                        }).catch(e => {
                            // log the errors before re-throwing
                            console.error(`Error loading MapStore extension "${pluginName}":`, e); // eslint-disable-line
                            return null;
                        });
                    })).then((loaded) => {
                        if (reducersList.length) {
                            store.dispatch(reducersLoaded(reducersList));
                        }
                        callback(
                            loaded
                                .filter(l => l !== null) // exclude extensions that triggered errors
                                .reduce((previous, current) => {
                                    return { ...previous, ...current.plugin };
                                }, {}),
                            loaded
                                .filter(l => l !== null) // exclude extensions that triggered errors
                                .map(p => p.translations).filter(p => p !== ""));
                    }).catch(() => {
                        callback({}, []);
                    });
                }).catch(() => {
                    callback({}, []);
                });
            }
            return callback({}, []);
        };
    }

    return WithExtensions;
}

export default withExtensions;

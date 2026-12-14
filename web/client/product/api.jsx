/**
 * Copyright 2017, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 *  Resolve script directory at runtime so chunks, themes, and assets load
 *  from the script's host/path in cross-origin embeds
*/
const resolveScriptPath = () => {
    if (typeof window !== 'undefined' && window.MAPSTORE_PUBLIC_PATH) {
        return window.MAPSTORE_PUBLIC_PATH.replace(/\/+$/, '');
    }
    const scriptEl = document.currentScript ||
        document.getElementById('ms2-api') ||
        Array.from(document.getElementsByTagName('script')).find((s) => s.src && /\/ms2-api(\.js)?(\?|$)/.test(s.src));
    if (scriptEl && scriptEl.src) {
        return scriptEl.src.substring(0, scriptEl.src.lastIndexOf('/'));
    }
    return 'dist';
};

const scriptPath = resolveScriptPath();

// eslint-disable-next-line camelcase, no-undef
__webpack_public_path__ = scriptPath + '/';

// Set before Cesium loads so Workers/Assets resolve relative to the API bundle
if (typeof window !== 'undefined' && !window.CESIUM_BASE_URL) {
    window.CESIUM_BASE_URL = scriptPath + '/cesium/';
}

// Require after __webpack_public_path__ so dynamic chunk imports use the runtime public path
const MapStore2 = require('../jsapi/MapStore2').default;
const pluginsDefinition = require('./plugins').default;

const basePrefix = scriptPath === 'dist' ? '' : `${scriptPath.replace(/\/dist$/, '')}/`;

const api = {
    create: (container, opts = {}, component) => MapStore2.create(
        container,
        {
            ...opts,
            _defaultBasePath: basePrefix,
            _defaultThemePath: scriptPath + '/themes',
            _defaultTranslationsPath: basePrefix + 'translations',
            _defaultVersionUrl: basePrefix + 'version.txt'
        },
        pluginsDefinition,
        component
    )
};

if (typeof window !== 'undefined') {
    window.MapStore2 = api;
    window.dispatchEvent(new CustomEvent('mapstore:ready', { detail: api }));
}

export default api;

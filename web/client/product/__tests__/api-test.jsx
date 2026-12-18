/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import expect from 'expect';
import MapStore2 from '../../jsapi/MapStore2';

describe('product api entrypoint', () => {
    const prevPublicPath = window.MAPSTORE_PUBLIC_PATH;
    const prevCesiumBaseUrl = window.CESIUM_BASE_URL;
    const prevMapStore2 = window.MapStore2;
    // eslint-disable-next-line camelcase, no-undef
    const prevWebpackPublicPath = __webpack_public_path__;
    let readyEvents = [];
    let onReady = null;
    let createSpy = null;

    beforeEach(() => {
        readyEvents = [];
        onReady = (e) => readyEvents.push(e);
        window.addEventListener('mapstore:ready', onReady);
    });

    afterEach(() => {
        if (onReady) {
            window.removeEventListener('mapstore:ready', onReady);
            onReady = null;
        }
        if (createSpy) {
            createSpy.restore();
            createSpy = null;
        }
        if (prevPublicPath === undefined) {
            delete window.MAPSTORE_PUBLIC_PATH;
        } else {
            window.MAPSTORE_PUBLIC_PATH = prevPublicPath;
        }
        if (prevCesiumBaseUrl === undefined) {
            delete window.CESIUM_BASE_URL;
        } else {
            window.CESIUM_BASE_URL = prevCesiumBaseUrl;
        }
        if (prevMapStore2 === undefined) {
            delete window.MapStore2;
        } else {
            window.MapStore2 = prevMapStore2;
        }
        // eslint-disable-next-line camelcase, no-undef
        __webpack_public_path__ = prevWebpackPublicPath;
    });

    it('dispatches mapstore:ready, sets CESIUM_BASE_URL, and resolves default paths from MAPSTORE_PUBLIC_PATH', () => {
        window.MAPSTORE_PUBLIC_PATH = 'https://cdn.example.com/mapstore/dist/';
        delete window.CESIUM_BASE_URL;

        const api = require('../api').default;

        expect(window.MapStore2).toBe(api);
        expect(readyEvents.length).toBe(1);
        expect(readyEvents[0].detail).toBe(api);
        expect(window.CESIUM_BASE_URL).toBe('https://cdn.example.com/mapstore/dist/cesium/');

        createSpy = expect.spyOn(MapStore2, 'create').andReturn({ destroy: () => {} });
        api.create('container', { loadVersion: true });

        expect(createSpy).toHaveBeenCalled();
        const [container, opts, pluginsDef, component, defaults] = createSpy.calls[0].arguments;
        expect(container).toBe('container');
        expect(opts.loadVersion).toBe(true);
        expect(opts._defaultBasePath).toNotExist();
        expect(component).toNotExist();
        expect(defaults.basePath).toBe('https://cdn.example.com/mapstore/');
        expect(defaults.themePath).toBe('https://cdn.example.com/mapstore/dist/themes');
        expect(defaults.translationsPath).toBe('https://cdn.example.com/mapstore/translations');
        expect(defaults.versionUrl).toBe('https://cdn.example.com/mapstore/version.txt');
        expect(pluginsDef && pluginsDef.plugins).toExist();
    });
});

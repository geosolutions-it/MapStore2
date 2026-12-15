/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import * as Cesium from 'cesium';
import tinycolor from 'tinycolor2';

import Layers from '../../../../utils/cesium/Layers';
import { createSession } from '../../../../api/GoogleMapTiles';
import {
    getGoogleMapTilesAPIKey,
    isGoogleKeyRefreshed,
    isSessionChanged
} from '../../../../utils/GoogleMapTilesUtils';
import googleOnWhiteLogo from '../img/google_on_white_hdpi.png';
import googleOnNonWhiteLogo from '../img/google_on_non_white_hdpi.png';

/**
 * Background layer based on the Google Map Tiles API (`Cesium.Google2DImageryProvider`).
 * The session is created with `createSession` instead of `Google2DImageryProvider.fromUrl`,
 * because `fromUrl` does not support a base map with layer types (e.g. satellite with roadmap labels),
 * see `createSession` in `api/GoogleMapTiles` for details.
 * The copyright of each level is requested by the provider itself (`getViewportCredits`).
 * Limits: the session token is not renewed (it lasts about two weeks).
 */

/**
 * Google requires its logo, displayed as credit on the screen.
 * As for the Google Photorealistic 3D Tiles, the logo version depends on the page background color.
 * @return {Cesium.Credit} the credit with the Google logo
 */
export const getGoogleCredit = () => {
    const bodyStyle = window?.getComputedStyle ? window.getComputedStyle(document.body, null) : null;
    const bodyBackgroundColor = bodyStyle?.getPropertyValue ? bodyStyle.getPropertyValue('background-color') : '#ffffff';
    const src = tinycolor(bodyBackgroundColor).isDark()
        ? googleOnNonWhiteLogo
        : googleOnWhiteLogo;
    return new Cesium.Credit(`<img src="${src}" alt="Google" title="Google" style="padding:0 0.5rem"/>`, true);
};

/**
 * Creates the imagery provider.
 * Without API key it returns `undefined`: cesium/Layer.jsx handles `null` as creation error, while
 * the key can arrive later with the request configuration rules (e.g. GeoNode `/api/v2/reqrules`).
 * When the rules change (`requestRuleRefreshHash`), `update` creates the provider with the new key.
 * @param {object} options layer options
 * @return {Promise<Cesium.Google2DImageryProvider>|undefined} the provider, or undefined without API key
 */
const createProvider = (options, key) =>
    createSession(options, key)
        .then(({ session, tileWidth, tileHeight }) => new Cesium.Google2DImageryProvider({
            key,
            session,
            tileWidth,
            tileHeight,
            credit: getGoogleCredit()
        }))
        .catch((e) => {
            console.error('Google Map Tiles layer error:', e); // eslint-disable-line no-console
            throw e;
        });

export const createLayer = (options) => {
    const key = getGoogleMapTilesAPIKey();
    if (!key) {
        console.warn('Google Map Tiles layer: missing API key, waiting for a request configuration rule for https://tile.googleapis.com/ (params.key) or apiKeys.googleMapTilesAPIKey in localConfig.json'); // eslint-disable-line no-console
    }
    return key ? createProvider(options, key) : undefined;
};

Layers.registerType('googletile', {
    create: createLayer,
    update: (layer, newOptions, oldOptions) => {
        if (isGoogleKeyRefreshed(newOptions, oldOptions) || layer && isSessionChanged(newOptions, oldOptions)) {
            return createLayer(newOptions) || null;
        }
        return null;
    }
});

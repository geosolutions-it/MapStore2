/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import TileLayer from 'ol/layer/Tile';
import Google from 'ol/source/Google';
import TileImage from 'ol/source/TileImage';

import Layers from '../../../../utils/openlayers/Layers';
import {
    getGoogleMapTilesAPIKey,
    getSessionOptions,
    isSessionChanged
} from '../../../../utils/GoogleMapTilesUtils';
import googleOnWhiteLogo from '../../cesium/img/google_on_white_hdpi.png';
import googleOnNonWhiteLogo from '../../cesium/img/google_on_non_white_hdpi.png';

/**
 * Background layer based on the Google Map Tiles API (`ol/source/Google`).
 * The source manages the session token (creation and renewal) and the viewport attributions.
 * The session is requested only when the layer is visible, to avoid requests for hidden backgrounds:
 * hidden layers use an empty placeholder source, because openlayers/Layer.jsx needs a source to listen the loading events.
 * When the layer becomes visible or the session options change, `update` returns a new layer,
 * so openlayers/Layer.jsx replaces it and listens the events of the new source.
 */

const isVisible = (options) => options.visibility !== false;

/**
 * Google requires its logo on the map: the logo is added before the copyright returned by the source
 * @param {object} sessionOptions session options
 * @return {string} html of the logo
 */
export const getGoogleLogo = (sessionOptions) => {
    const src = sessionOptions.mapType === 'satellite' && !sessionOptions.overlay
        ? googleOnNonWhiteLogo
        : googleOnWhiteLogo;
    return `<img src="${src}" alt="Google" title="Google" style="height:1em;vertical-align:middle"/>`;
};

// ol/source/Google sets its own attributions function each time a session is created,
// so the wrapper is applied again when needed
const addLogoToAttributions = (source, logo) => {
    const getAttributions = source.getAttributions();
    if (!getAttributions || getAttributions.googleLogo) {
        return;
    }
    const withLogo = (frameState) => Promise.resolve(getAttributions(frameState))
        .then((copyright) => [logo, ...[].concat(copyright || [])].join(' '));
    withLogo.googleLogo = true;
    source.setAttributions(withLogo);
};

export const createSource = (options) => {
    const sessionOptions = getSessionOptions(options);
    const source = new Google({
        key: getGoogleMapTilesAPIKey(),
        ...sessionOptions
    });
    const logo = getGoogleLogo(sessionOptions);
    let errorNotified = false;
    source.on('change', () => {
        const state = source.getState();
        if (state === 'ready') {
            addLogoToAttributions(source, logo);
        }
        if (state === 'error' && !errorNotified) {
            errorNotified = true;
            console.error('Google Map Tiles layer error:', source.getError()); // eslint-disable-line no-console
            if (options.onError) {
                options.onError();
            }
        }
    });
    return source;
};

// empty source for hidden layers, it does not request any tile
const createPlaceholderSource = () => {
    const source = new TileImage({});
    source.set('googlePlaceholder', true);
    return source;
};

const isPlaceholder = (layer) => !!layer?.getSource()?.get('googlePlaceholder');

const disposeSource = (layer) => {
    const source = layer && layer.getSource();
    if (source) {
        source.dispose();
    }
};

const createLayer = (options) => {
    if (!getGoogleMapTilesAPIKey()) {
        console.error('Google Map Tiles layer: missing API key, set apiKeys.googleMapTilesAPIKey in localConfig.json'); // eslint-disable-line no-console
        if (options.onError) {
            options.onError();
        }
        return null;
    }
    return new TileLayer({
        msId: options.id,
        opacity: options.opacity !== undefined ? options.opacity : 1,
        visible: isVisible(options),
        zIndex: options.zIndex,
        // the Google source (and so the session) is created only for visible layers
        source: isVisible(options) ? createSource(options) : createPlaceholderSource(),
        minResolution: options.minResolution,
        maxResolution: options.maxResolution
    });
};

Layers.registerType('googletile', {
    create: createLayer,
    update: (layer, newOptions, oldOptions) => {
        const placeholder = isPlaceholder(layer);
        if (placeholder && isVisible(newOptions) || !placeholder && isSessionChanged(newOptions, oldOptions)) {
            disposeSource(layer);
            return createLayer(newOptions);
        }
        if (oldOptions.minResolution !== newOptions.minResolution) {
            layer.setMinResolution(newOptions.minResolution === undefined ? 0 : newOptions.minResolution);
        }
        if (oldOptions.maxResolution !== newOptions.maxResolution) {
            layer.setMaxResolution(newOptions.maxResolution === undefined ? Infinity : newOptions.maxResolution);
        }
        return null;
    },
    remove: (options, map, mapId, layer) => {
        // clears the session renewal timer of ol/source/Google
        disposeSource(layer);
    }
});

/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { get, find } from 'lodash';
import { createSelector } from 'reselect';
import { createControlEnabledSelector } from '../../../selectors/controls';
import { layersSelector, rawGroupsSelector } from '../../../selectors/layers';
import { mapSelector } from '../../../selectors/map';
import { currentTimeSelector, layerDimensionDataSelectorCreator, offsetTimeSelector } from '../../../selectors/dimension';
import { CONTROL_NAME } from '../constants';
import { getDerivedLayersVisibility } from '../../../utils/LayersUtils';
import {
    getLayerTimeDimension,
    isLayerTimeSeriesSupported,
    resolveTimeRange
} from '../utils/TimeSeriesUtils';

const controlEnabledSelector = createControlEnabledSelector(CONTROL_NAME);
export const isTimeSeriesEnabledSelector = (state) => !!controlEnabledSelector(state);
export const isLoadingSelector = (state) => !!state?.timeSeries?.loading;
export const selectedLayerIdSelector = (state) => state?.timeSeries?.selectedLayerId || null;
export const pointSelector = (state) => state?.timeSeries?.point || null;
export const resultSelector = (state) => state?.timeSeries?.result || null;
export const errorSelector = (state) => state?.timeSeries?.error || null;
export const timeDataMapSelector = (state) => state?.dimension?.data?.time;

/**
 * Gets the cached ncWMS endpoint capability probe map
 * @param {object} state - The Redux state
 * @returns {object} Probe results keyed by normalized base WMS URL
 */
export const probesSelector = (state) => state?.timeSeries?.probes || {};

/**
 * Checks whether TimeSeries is listening for map click events
 * @param {object} state - The Redux state
 * @returns {boolean} True when registered on map click listeners
 */
export const isListeningClickSelector = (state) =>
    !!get(mapSelector(state), 'eventListeners.click', []).includes(CONTROL_NAME);

/**
 * Selects visible map layers eligible for ncWMS GetTimeSeries querying
 * @param {object} state - The Redux state
 * @returns {object[]} Supported visible layers
 */
export const supportedTimeSeriesLayersSelector = createSelector(
    [layersSelector, rawGroupsSelector, probesSelector, timeDataMapSelector],
    (layers, groups, probes, timeDataMap = {}) => getDerivedLayersVisibility(layers, groups).filter((layer) =>
        !!layer?.visibility && isLayerTimeSeriesSupported(layer, probes, timeDataMap[layer.id])
    )
);

/**
 * Resolves the active TimeSeries target layer
 * @param {object} state - The Redux state
 * @returns {?object} The active supported layer
 */
export const selectedTimeSeriesLayerSelector = createSelector(
    [supportedTimeSeriesLayersSelector, selectedLayerIdSelector],
    (layers, selectedId) => {
        if (!layers.length) {
            return null;
        }
        return find(layers, { id: selectedId })
            || layers[0];
    }
);

/**
 * Gets normalized time dimension metadata for the selected TimeSeries layer
 * @param {object} state - The Redux state
 * @returns {?object} Normalized time domain descriptor
 */
export const selectedLayerTimeDomainSelector = (state) => {
    const layer = selectedTimeSeriesLayerSelector(state);
    if (!layer) {
        return null;
    }
    const stateTime = layerDimensionDataSelectorCreator(layer.id, 'time')(state);
    return getLayerTimeDimension(layer, stateTime);
};

/**
 * Resolves the effective WMS `TIME` parameter and Timeline cursor state
 * @param {object} state - The Redux state
 * @returns {object} Resolved time range and cursor metadata
 */
export const resolvedTimeRangeSelector = (state) => {
    const currentTime = currentTimeSelector(state);
    const offsetTime = offsetTimeSelector(state);
    const layerDomain = selectedLayerTimeDomainSelector(state);
    return resolveTimeRange({
        currentTime,
        offsetTime,
        layerDomain
    });
};

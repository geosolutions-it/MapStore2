/*
 * Copyright 2020, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { createSelector } from 'reselect';

import { getSelectedLayer } from './layers';
import { getWFSLayerName } from '../utils/LayersUtils';

export const layerDownloadControlEnabledSelector = state => state?.controls?.layerdownload?.enabled;
export const downloadOptionsSelector = state => state?.layerdownload?.downloadOptions;
export const loadingSelector = state => state?.layerdownload?.loading;
export const checkingWPSAvailabilitySelector = state => state?.layerdownload?.checkingWPSAvailability;
export const wfsFormatsSelector = state => state?.layerdownload?.wfsFormats;
export const formatsLoadingSelector = state => state?.layerdownload?.formatsLoading;
export const wpsAvailableSelector = state => state?.layerdownload?.wpsAvailable;
export const serviceSelector = state => state?.layerdownload?.service;

export const downloadLayerSelector = state => state?.layerdownload?.downloadLayer;

/**
 * Returns what the caller of the export asked for: `filterObj` and `propertyNames`.
 */
export const downloadRequestSelector = state => state?.layerdownload?.downloadRequest;

/**
 * Returns the attributes to export, or `undefined` to export all of them.
 */
export const downloadPropertyNamesSelector = state => downloadRequestSelector(state)?.propertyNames;

/**
 * Returns the layer to export: the one passed by the caller, or the selected layer.
 */
export const exportLayerSelector = createSelector(
    downloadLayerSelector,
    getSelectedLayer,
    (downloadLayer, mapLayer) => downloadLayer || mapLayer
);

/**
 * Returns the filter of the exported data, in MapStore filter format.
 * It is the filter passed by the caller, or the whole layer when the caller passed none.
 */
export const wfsFilterSelector = createSelector(
    exportLayerSelector,
    downloadRequestSelector,
    (layer, request) => {
        const typeName = getWFSLayerName(layer);
        if (!typeName) {
            return null;
        }
        return {
            featureTypeName: typeName,
            filterType: 'OGC',
            ogcVersion: '1.1.0',
            ...request?.filterObj
        };
    }
);
export const exportDataResultsControlEnabledSelector = state => state?.controls?.exportDataResults?.enabled;
export const exportDataResultsSelector = state => state?.layerdownload?.results;
export const checkingExportDataEntriesSelector = state => state?.layerdownload?.checkingExportDataEntries;

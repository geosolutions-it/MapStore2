/*
 * Copyright 2020, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { createSelector } from 'reselect';

import { isFeatureGridOpen } from './featuregrid';
import { getSelectedLayer } from './layers';
import { wfsFilter } from './query';
import { composeFilterObject } from '../components/widgets/enhancers/utils';

import { getTableWidgets, createPathSelector, getDependenciesMap, dependenciesSelector } from './widgets';
import { getWFSLayerName } from '../utils/LayersUtils';
import { getAttributesNames } from '../utils/FeatureGridUtils';
import { composeAttributeFilters } from '../utils/FilterUtils';
import { buildDependencies } from '../components/widgets/enhancers/dependenciesToWidget';

export const layerDownloadControlEnabledSelector = state => state?.controls?.layerdownload?.enabled;
export const downloadOptionsSelector = state => state?.layerdownload?.downloadOptions;
export const loadingSelector = state => state?.layerdownload?.loading;
export const checkingWPSAvailabilitySelector = state => state?.layerdownload?.checkingWPSAvailability;
export const wfsFormatsSelector = state => state?.layerdownload?.wfsFormats;
export const formatsLoadingSelector = state => state?.layerdownload?.formatsLoading;
export const wpsAvailableSelector = state => state?.layerdownload?.wpsAvailable;
export const serviceSelector = state => state?.layerdownload?.service;

export const downloadLayerSelector = state => state?.layerdownload?.downloadLayer;

const downloadWidgetSelector = createSelector(
    downloadLayerSelector,
    getTableWidgets,
    (downloadLayer, tables) => downloadLayer?.widgetId
        ? tables.find(table => table.id === downloadLayer.widgetId)
        : null
);

export const exportLayerSelector = createSelector(
    getSelectedLayer,
    downloadLayerSelector,
    downloadWidgetSelector,
    (mapLayer, downloadLayer, widget) => widget ? downloadLayer : mapLayer || downloadLayer
);

export const wfsFilterSelector = createSelector(
    isFeatureGridOpen,
    wfsFilter,
    getSelectedLayer,
    downloadLayerSelector,
    downloadWidgetSelector,
    state => state,
    (
        featureGridOpen,
        wfsFilterObj,
        mapLayer,
        downloadLayer,
        widget,
        state
    ) => {
        const selectedLayer = widget ? downloadLayer : mapLayer || downloadLayer;
        const typeName = getWFSLayerName(selectedLayer);
        const defaultFilter = typeName ? { featureTypeName: typeName, filterType: 'OGC', ogcVersion: '1.1.0' } : null;
        let updatedFilter = widget?.filter;
        if (widget?.quickFilters && (widget.filter || defaultFilter)) {
            updatedFilter = composeFilterObject(widget.filter || defaultFilter, widget.quickFilters, widget.options);
        }
        const dependencies = widget?.mapSync && widget.dependenciesMap
            ? buildDependencies(widget.dependenciesMap, dependenciesSelector(state), widget.id)
            : null;
        if (widget?.layer && dependencies?.layer?.name === widget.layer.name) {
            if (dependencies.quickFilters) {
                updatedFilter = composeFilterObject(updatedFilter || defaultFilter, dependencies.quickFilters, dependencies.options);
            }
            if (dependencies.filter) {
                const base = updatedFilter || defaultFilter;
                updatedFilter = { ...base, ...composeAttributeFilters([base, dependencies.filter]) };
            }
        }
        // The rows of the table also depend on the filters applied to it by other widgets, e.g. a dynamic filter.
        if (widget?.interactionFilters?.length) {
            const base = updatedFilter || defaultFilter;
            updatedFilter = { ...base, filters: [...(base?.filters || []), ...widget.interactionFilters] };
        }
        return featureGridOpen && !widget ? wfsFilterObj || updatedFilter : typeName ? updatedFilter || defaultFilter : null;
    }
);
export const exportDataResultsControlEnabledSelector = state => state?.controls?.exportDataResults?.enabled;
export const exportDataResultsSelector = state => state?.layerdownload?.results;
export const checkingExportDataEntriesSelector = state => state?.layerdownload?.checkingExportDataEntries;

/**
 * Returns the attributes shown by the table widget that started the download, so the export matches the table.
 * Returns `null` when the download does not come from a table widget.
 */
export const widgetDownloadPropertyNamesSelector = createSelector(
    downloadWidgetSelector,
    widget => {
        const propertyNames = getAttributesNames(widget?.options?.propertyName);
        if (!propertyNames?.length) {
            return null;
        }
        return propertyNames.filter(name => !widget.options?.columnSettings?.[name]?.hide);
    }
);

/**
 * Returns the viewport of the map the table widget that started the download is synchronized with,
 * so the export contains only the rows the table shows. Returns `null` otherwise.
 */
export const widgetDownloadViewportSelector = state => {
    const widget = downloadWidgetSelector(state);
    if (widget?.mapSync && !widget.dependenciesMap) {
        const viewport = dependenciesSelector(state).viewport;
        return viewport?.bounds ? viewport : null;
    }
    const path = widget?.mapSync && widget.dependenciesMap?.viewport;
    const resolvedPath = path && (getDependenciesMap(state)[path] || path);
    const viewport = resolvedPath && createPathSelector(resolvedPath)(state);
    return viewport?.bounds ? viewport : null;
};

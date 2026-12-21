/**
  * Copyright 2017, GeoSolutions Sas.
  * All rights reserved.
  *
  * This source code is licensed under the BSD-style license found in the
  * LICENSE file in the root directory of this source tree.
  */

import { head, get, isObject } from 'lodash';
import { createSelector } from 'reselect';

import { getCapabilities, getFeatureTypeName } from '../api/featuresource';

import { getLayerFromId } from './layers';
import { getGeometryAttribute } from '../utils/FeatureSchemaUtils';
import { currentLocaleSelector } from './locale';
import { isSimpleGeomType } from '../utils/MapUtils';
import { removeViewportFilter, toChangesMap, VIEWPORT_FILTER_ID } from '../utils/FeatureGridUtils';
import { layerDimensionSelectorCreator } from './dimension';
import { isUserAllowedSelectorCreator } from './security';
import {isCesium, mapTypeSelector} from './maptype';
import { attributesSelector, featureSchemaSelector } from './query';
import { createShallowSelectorCreator } from "../utils/ReselectUtils";
import isEqual from "lodash/isEqual";
import { mapBboxSelector, projectionSelector } from "./map";
import { bboxToFeatureGeometry } from "../utils/CoordinatesUtils";
import { MapLibraries } from '../utils/MapTypeUtils';

export const getLayerById = getLayerFromId;
export const getTitle = (layer = {}) => layer.title || layer.name;
export const selectedLayerIdSelector = state => get(state, "featuregrid.selectedLayer");
export const getCustomAttributeSettings = (state, att) => get(state, `featuregrid.attributes[${att.name || att.attribute}]`);
export const customAttributesSettingsSelector = (state) => get(state, `featuregrid.attributes`);
export const selectedFeaturesSelector = state => state && state.featuregrid && state.featuregrid.select;
export const changesSelector = state => state && state.featuregrid && state.featuregrid.changes;
export const newFeaturesSelector = state => state && state.featuregrid && state.featuregrid.newFeatures;
export const selectedFeatureSelector = state => head(selectedFeaturesSelector(state));

export const geomTypeSelectedFeatureSelector = state => {
    const schema = featureSchemaSelector(state);
    if (schema) {
        return getGeometryAttribute(schema)?.localType ?? null;
    }
    return null;
};


export const hasGeometrySelectedFeature = (state) => {
    let ft = selectedFeatureSelector(state);
    if (ft) {
        let changes = toChangesMap(changesSelector(state));
        if (changes[ft.id] && changes[ft.id].geometry !== null) {
            return true;
        }
        if (changes[ft.id] && changes[ft.id].geometry === null) {
            return false;
        }
        if (ft._new && head(newFeaturesSelector(state)) && head(newFeaturesSelector(state)).geometry === null ) {
            return false;
        }
        if (ft._new && head(newFeaturesSelector(state)) && head(newFeaturesSelector(state)).geometry !== null ) {
            return true;
        }
        if (ft.geometry === null) {
            return false;
        }
        return true;
    }
    return false;
};

export const notSupportedGeometries = ['Geometry', 'GeometryCollection'];

export const hasSupportedGeometry = state => head(notSupportedGeometries.filter(g => geomTypeSelectedFeatureSelector(state) === g)) ? false : true;
export const hasChangesSelector = state => changesSelector(state) && changesSelector(state).length > 0;
export const hasNewFeaturesSelector = state => newFeaturesSelector(state) && newFeaturesSelector(state).length > 0;
export const getAttributeFilters = state => state && state.featuregrid && state.featuregrid.filters;
export const selectedLayerParamsSelector = state => get(getLayerById(state, selectedLayerIdSelector(state)), "params");
export const selectedLayerSelector = state => getLayerById(state, selectedLayerIdSelector(state));
/**
 * Capabilities of the source of the selected layer. Memoized, the object identity
 * has to stay stable or the grid rebuilds its columns and filter renderers.
 */
export const featureSourceCapabilitiesSelector = createSelector(
    selectedLayerSelector,
    (layer) => getCapabilities(layer)
);
export const editingAllowedRolesSelector = state => get(state, "featuregrid.editingAllowedRoles", ["ADMIN"]);
export const editingAllowedGroupsSelector = state => get(state, "featuregrid.editingAllowedGroups", []);
export const canEditSelector = state => state && state.featuregrid && state.featuregrid.canEdit;
/**
 * selects featuregrid state
 * @name featuregrid
 * @memberof selectors
 * @static
 */


/**
 * selects the state of featuregrid open
 * @memberof selectors.featuregrid
 * @param  {object}  state applications state
 * @return {Boolean}       true if the featuregrid is open, false otherwise
 */
export const isFeatureGridOpen = state => state && state.featuregrid && state.featuregrid.open;

/**
 * get a filter for an attribute
 * @memberof selectors.featuregrid
 * @param  {object} state Application's state
 * @param  {string} name  The name of the attribute
 * @return {object}       The filter for the attribute
 */
export const getAttributeFilter = (state, name) => get(getAttributeFilters(state), name);
/**
 * Get's the title of the selected layer
 * @memberof selectors.featuregrid
 * @param  {object} state the application's state
 * @return {startDrawingFeature} the title of the current selected layer
 */
export const getTitleSelector = state => {
    const title = getTitle(getLayerById(state, selectedLayerIdSelector(state)));
    return isObject(title) ? title[currentLocaleSelector(state)] || title.default || '' : title;
};
const STANDARD_FIELDS = [];
/**
 * Returns the current selected layer (featuregrid) fields, if any.
 * @param {*} state
 * @returns {object} the current selected layer fields, if any
 */
export const selectedLayerFieldsSelector = state => {
    const layer = getLayerById(state, selectedLayerIdSelector(state));
    const fields = get(layer, "fields", STANDARD_FIELDS);
    return fields;
};
export const getCustomizedAttributes = state => {
    return (attributesSelector(state) || []).map(att => {
        const custom = getCustomAttributeSettings(state, att);
        if (custom) {
            return {
                ...att,
                ...custom
            };
        }
        return att;
    });
};
export const modeSelector = state => state && state.featuregrid && state.featuregrid.mode;
export const selectedFeaturesCount = state => (selectedFeaturesSelector(state) || []).length;
export const changesMapSelector = state => toChangesMap(changesSelector(state));
export const hasGeometrySelector = state => hasGeometrySelectedFeature(state);
export const showAgainSelector = state => get(state, "featuregrid.showAgain", false);
/**
 * determines if the time sync button should be shown
 */
export const showTimeSync = state => {
    const showEnabled = get(state, "featuregrid.showTimeSync", false);
    if (showEnabled) {
        const layerId = selectedLayerIdSelector(state);
        return layerDimensionSelectorCreator({id: layerId}, 'time')(state);
    }
    return null;
};
export const timeSyncActive = state => get(state, "featuregrid.timeSync", false);
export const isSavingSelector = state => state && state.featuregrid && state.featuregrid.saving;
export const isSavedSelector = state => state && state.featuregrid && state.featuregrid.saved;
export const isDrawingSelector = state => state && state.featuregrid && state.featuregrid.drawing;
export const multiSelect = state => get(state, "featuregrid.multiselect", false);

export const hasNewFeaturesOrChanges = state => hasNewFeaturesSelector(state) || hasChangesSelector(state);
export const isSimpleGeomSelector = state => isSimpleGeomType(geomTypeSelectedFeatureSelector(state));
/**
 * check if the feature geometry is supported for editing
 * @function
 * @memberof selectors.featuregrid
 * @param  {object}  state applications state
 * @return {boolean}       true if the geometry is supported, false otherwise
 */
/**
 * get selected layer name
 * @function
 * @memberof selectors.featuregrid
 * @param  {object}  state applications state
 * @return {string}       name of selected layer
 */
export const selectedLayerNameSelector = state => {
    const layer = getLayerById(state, selectedLayerIdSelector(state));
    return getFeatureTypeName(layer) || '';

};
/**
 * Returns well known vendor params of the selected layer to be used in feature grid.
 * returns an object that contains `viewParams` and `cqlFilter` getting them from the params object of the layer
 */
export const queryOptionsSelector = state => {
    const params = selectedLayerParamsSelector(state);
    const viewParams = params && (params.VIEWPARAMS || params.viewParams || params.viewparams);
    const cqlFilter = params && (params.CQL_FILTER || params.cqlFilter || params.cql_filter);
    return {
        viewParams,
        cqlFilter
    };
};
export const isEditingAllowedSelector = (state) => {
    const allowedRoles = editingAllowedRolesSelector(state);
    const allowedGroups = editingAllowedGroupsSelector(state);
    const canEdit = canEditSelector(state);
    const isAllowed = isUserAllowedSelectorCreator({
        allowedRoles,
        allowedGroups
    })(state);
    return (canEdit || isAllowed) && !isCesium(state);
};
export const paginationSelector = state => get(state, "featuregrid.pagination");
export const useLayerFilterSelector = state => get(state, "featuregrid.useLayerFilter", true);

export const isViewportFilterActive = state => get(state, 'featuregrid.viewportFilter', null);

export const isFilterByViewportSupported = state => mapTypeSelector(state) !== MapLibraries.CESIUM;

export const viewportFilter = createShallowSelectorCreator(isEqual)(
    isViewportFilterActive,
    mapBboxSelector,
    projectionSelector,
    state => get(state, 'query.filterObj.filters'),
    featureSchemaSelector,
    isFilterByViewportSupported,
    (viewportFilterIsActive, box, projection, filters, schema, viewportFilterIsSupported) => {
        // a separate entry joined with AND, so it never widens a multi-selection
        const viewport = viewportFilterIsActive && viewportFilterIsSupported && box ? [{
            id: VIEWPORT_FILTER_ID,
            format: 'mapstore-query-panel',
            version: '1.0.0',
            spatialField: {
                geometry: {
                    ...bboxToFeatureGeometry(box.bounds),
                    projection
                },
                attribute: getGeometryAttribute(schema)?.name,
                method: "Rectangle",
                operation: "INTERSECTS"
            }
        }] : [];
        // the previous viewport is replaced, as the result is merged over the last query
        return filters || viewport.length
            ? { filters: [...(removeViewportFilter({ filters }).filters ?? []), ...viewport] }
            : {};
    }
);

/**
 * Returns true when neither the feature schema nor the loaded features expose a geometry field.
 */
export const hasNoGeometry = (state) => {
    const schema = featureSchemaSelector(state);
    if (schema && getGeometryAttribute(schema)) {
        return false;
    }
    const features = get(state, "featuregrid.features", []);
    if (features.length === 0) {
        return false;
    }
    return !(features || []).some(({ geometry }) => geometry);
};

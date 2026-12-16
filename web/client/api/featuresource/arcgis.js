/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import Rx from 'rxjs';
import { intersection, isEmpty, isNil, trimEnd, uniq, uniqBy } from 'lodash';

import { getFeatureLayerSchema, queryFeatureLayer } from '../ArcGIS';
import { describeFeatureTypeToInfo } from '../../utils/FeatureTypeUtils';
import { toFeatureCollection, filterFeatureCollection } from '../../utils/VectorFeaturesUtils';
import { toCQLFilter } from '../../utils/FilterUtils';
import { getConverter } from '../../utils/filter/converters';
import { esriFieldsToFilterTypes, esriLayerToFeatureType } from '../../utils/ArcGISUtils';
import { unsupportedFilter } from '../../utils/arcgis/FilterBuilder';

export const GEOMETRY_PROPERTY_NAME = 'geometry';

/**
 * Most identifiers a filter may resolve to in one request
 */
export const MAX_FILTER_IDS = 20000;

/**
 * Build the feature type info from a feature type description
 * @param {object} data the feature type description
 * @param {object[]} [fields=[]] the `fields` of the layer
 * @returns {object} the feature type info
 */
export const toInfo = (data, fields = []) => describeFeatureTypeToInfo(data, fields);

/**
 * Name identifying the feature type of an ArcGIS layer, the layer name alone being
 * its index inside the service
 * @param {object} layer the layer
 * @returns {string} the feature type name
 */
export const getTypeName = (layer = {}) => layer.url
    ? `${trimEnd(layer.url, '/')}/${layer.name ?? 0}`
    : layer.name;

/**
 * Url of the Feature Service of an ArcGIS layer
 * @param {object} layer the layer
 * @returns {string} the url
 */
export const getUrl = (layer) => layer?.url;

const schemaOf = (layer = {}) => getFeatureLayerSchema(layer.url, layer.name, { authSourceId: layer?.security?.sourceId });

/**
 * Describe an ArcGIS Feature Service layer from the metadata of the layer
 * @param {object} layer the layer
 * @param {object} options `fields`
 * @returns {object} promise of the feature type info
 */
export const describe = (layer = {}, { fields = [] } = {}) =>
    schemaOf(layer).then((schema) => toInfo(
        esriLayerToFeatureType(schema, getTypeName(layer), GEOMETRY_PROPERTY_NAME),
        fields
    ));

const sortClause = ({ sortBy, sortOrder } = {}, objectIdField) => {
    if (!sortBy) {
        // paging is stable only against an explicit order
        return objectIdField ? `${objectIdField} ASC` : undefined;
    }
    const descending = `${sortOrder}`.toUpperCase().startsWith('D');
    return `${sortBy} ${descending ? 'DESC' : 'ASC'}`;
};

const toCollection = (features, totalFeatures) => ({
    ...toFeatureCollection(features),
    numberMatched: totalFeatures,
    totalFeatures
});

/**
 * Translate a filter object into the query parameters of the requests that answer it
 * @param {object} filter the filter object
 * @param {object} [fieldTypes={}] `{attributeName: 'number'|'string'|'date'}`
 * @returns {object[]} the parameter sets, their results to be unioned
 */
export const toQueryParams = (filter, fieldTypes = {}) => {
    const cql = toCQLFilter(filter);
    // an unreadable filter must not fall back to the whole layer
    if (cql instanceof Error) {
        throw cql;
    }
    if (!cql) {
        return [{ where: '1=1' }];
    }
    return getConverter('cql', 'arcgis')({ format: 'cql', body: cql }, { fieldTypes }).queries;
};

/**
 * The requests a parameter set needs, one per geometry, their identifiers to be intersected
 * @param {object} params a parameter set of {@link toQueryParams}
 * @returns {object[]} the parameter sets to run
 */
export const toSpatialRequests = ({ andSpatial = [], ...params }) => [
    params,
    ...andSpatial.map((spatial) => ({ where: params.where, ...spatial }))
];

const idsOf = (data) => data?.objectIds ?? [];

const featureIdOf = (feature, objectIdField) => feature?.id
    ?? feature?.properties?.[objectIdField || 'OBJECTID'];

const unionIds = (sets) => uniq(sets.reduce((acc, ids) => [...acc, ...ids], []));

const unionFeatures = (sets, objectIdField) => uniqBy(
    sets.reduce((acc, features) => [...acc, ...features], []),
    (feature) => featureIdOf(feature, objectIdField) ?? feature
);

const intersectFeatures = (sets, objectIdField) => {
    if (sets.length === 1) {
        return sets[0];
    }
    const common = intersection(...sets.map((features) => features
        .map((feature) => featureIdOf(feature, objectIdField))));
    return sets[0].filter((feature) => common.indexOf(featureIdOf(feature, objectIdField)) > -1);
};

// several requests can only be combined through their object ids
const needsIdentifiers = (queries) => queries.length > 1
    || queries.some(({ andSpatial }) => andSpatial?.length);

const requestOf = (layer) => (opts) => queryFeatureLayer(layer?.url, layer?.name, {
    authSourceId: layer?.security?.sourceId,
    ...opts
});

/**
 * Object identifiers the parameter sets match, geometries of a set intersected and sets unioned
 * @param {object} layer the layer
 * @param {object[]} queries the parameter sets of {@link toQueryParams}
 * @returns {object} promise of the identifiers
 */
export const getFilterIdentifiers = (layer, queries) => {
    const request = requestOf(layer);
    const identifiersOf = (params) => Promise.all(toSpatialRequests(params)
        .map((set) => request({ ...set, returnIdsOnly: true })))
        .then((responses) => responses.length === 1
            ? idsOf(responses[0])
            : intersection(...responses.map(idsOf)));
    return Promise.all(queries.map(identifiersOf)).then(unionIds);
};

/**
 * Query parameters a renderer adds to its requests, filter geometries resolved into identifiers
 * @param {object} layer the layer
 * @param {object} filter the filter object
 * @returns {object} promise of the parameters, empty when nothing is filtered
 */
export const getFilterRequestParams = (layer, filter) => {
    if (isEmpty(filter)) {
        return Promise.resolve({});
    }
    return schemaOf(layer).then((schema) => {
        const queries = toQueryParams(filter, esriFieldsToFilterTypes(schema?.fields));
        const [first] = queries;
        if (!needsIdentifiers(queries) && !first.geometry) {
            return first.where && first.where !== '1=1' ? { where: first.where } : {};
        }
        return getFilterIdentifiers(layer, queries).then((objectIds) => {
            if (objectIds.length > MAX_FILTER_IDS) {
                unsupportedFilter(`The filter matches more than ${MAX_FILTER_IDS} features, which this service cannot be queried for at once`);
            }
            // an empty match is not an absent filter, the renderer has to draw nothing
            return objectIds.length ? { objectIds: objectIds.join(',') } : { where: '1=0' };
        });
    });
};

/**
 * Get the features of an ArcGIS layer. A service that does not support pagination is read
 * up to the record limit of the server and paged client side.
 * @param {object} layer the layer
 * @param {object} filter the filter object
 * @param {object} options `startIndex`, `maxFeatures` and `sortOptions`
 * @returns {object} observable of the feature collection
 */
export const getFeatures = (layer, filter, options = {}) => {
    const { startIndex, maxFeatures } = options;
    return Rx.Observable.defer(() => schemaOf(layer).then((schema) => {
        const queries = toQueryParams(filter, esriFieldsToFilterTypes(schema?.fields));
        const objectIdField = schema?.objectIdField;
        const orderByFields = sortClause(options.sortOptions, objectIdField);
        const request = requestOf(layer);
        const pageSize = isNil(maxFeatures) ? schema?.maxRecordCount : maxFeatures;

        if (!schema?.supportsPagination) {
            const featuresOf = (params) => Promise.all(toSpatialRequests(params)
                .map((set) => request({ ...set, orderByFields })))
                .then((responses) => intersectFeatures(responses.map((data) => data?.features || []), objectIdField));
            return Promise.all(queries.map(featuresOf))
                .then((sets) => filterFeatureCollection(unionFeatures(sets, objectIdField), {}, { startIndex, maxFeatures }));
        }

        if (!needsIdentifiers(queries)) {
            return Promise.all([
                request({ ...queries[0], returnCountOnly: true }),
                request({ ...queries[0], orderByFields, resultOffset: startIndex, resultRecordCount: pageSize })
            ]).then(([count, data]) => {
                const features = data?.features || [];
                return toCollection(features, isNil(count?.count) ? features.length : count.count);
            });
        }

        return getFilterIdentifiers(layer, queries)
            .then((objectIds) => {
                if (!objectIds.length) {
                    return toCollection([], 0);
                }
                if (objectIds.length > MAX_FILTER_IDS) {
                    unsupportedFilter(`The filter matches more than ${MAX_FILTER_IDS} features, which this service cannot be queried for at once`);
                }
                return request({ objectIds, orderByFields, resultOffset: startIndex, resultRecordCount: pageSize })
                    .then((data) => toCollection(data?.features || [], objectIds.length));
            });
    }));
};

/**
 * Capabilities of an ArcGIS layer, read only and without query panel
 * @param {object} layer the layer
 * @returns {object} the capabilities
 */
export const capabilities = (layer) => ({
    browse: !!layer?.url,
    editing: false,
    attributeFilter: { operators: true },
    spatialFilter: true,
    advancedFilter: false,
    mapFilterSync: true,
    download: false
});

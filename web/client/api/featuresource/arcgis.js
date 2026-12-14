/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import Rx from 'rxjs';
import { isNil, trimEnd } from 'lodash';

import { getFeatureLayerSchema, queryFeatureLayer } from '../ArcGIS';
import { describeFeatureTypeToInfo } from '../../utils/FeatureTypeUtils';
import { toFeatureCollection, filterFeatureCollection } from '../../utils/VectorFeaturesUtils';
import { esriLayerToFeatureType, filterToWhere } from '../../utils/ArcGISUtils';

export const GEOMETRY_PROPERTY_NAME = 'geometry';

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
 * Get the features of an ArcGIS Feature Service layer. A service that does not support
 * pagination is read up to the record limit of the server and paged client side.
 * @param {object} layer the layer
 * @param {object} filter the filter object
 * @param {object} options `startIndex`, `maxFeatures` and `sortOptions`
 * @returns {object} observable of the feature collection
 */
export const getFeatures = (layer, filter, options = {}) => {
    const { startIndex, maxFeatures, sortOptions } = options;
    const where = filterToWhere(filter);
    return Rx.Observable.defer(() => schemaOf(layer).then((schema) => {
        const orderByFields = sortClause(sortOptions, schema?.objectIdField);
        const request = (opts) => queryFeatureLayer(layer?.url, layer?.name, {
            where,
            authSourceId: layer?.security?.sourceId,
            ...opts
        });
        if (!schema?.supportsPagination) {
            return request({ orderByFields })
                .then((data) => filterFeatureCollection(data?.features || [], {}, { startIndex, maxFeatures }));
        }
        return Promise.all([
            request({ returnCountOnly: true }),
            request({
                orderByFields,
                resultOffset: startIndex,
                resultRecordCount: isNil(maxFeatures) ? schema?.maxRecordCount : maxFeatures
            })
        ]).then(([count, data]) => {
            const features = data?.features || [];
            return toCollection(features, isNil(count?.count) ? features.length : count.count);
        });
    }));
};

/**
 * Capabilities of an ArcGIS Feature Service layer. The query API is read only and
 * serves the basic column filters alone.
 * @param {object} layer the layer
 * @returns {object} the capabilities
 */
export const capabilities = (layer) => ({
    browse: !!layer?.url,
    editing: false,
    attributeFilter: { operators: false },
    spatialFilter: false,
    advancedFilter: false,
    mapFilterSync: false,
    download: false
});

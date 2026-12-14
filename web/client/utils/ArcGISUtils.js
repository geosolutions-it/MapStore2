/*
 * Copyright 2024, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * Check if a service url is of type ImageServer
 * @param {string} serviceUrl service url
 * @return {boolean}
 */
export const isImageServerUrl = (serviceUrl = '') => serviceUrl.includes('ImageServer');
/**
 * Check if a service url is of type MapServer
 * @param {string} serviceUrl service url
 * @return {boolean}
 */
export const isMapServerUrl = (serviceUrl = '') => serviceUrl.includes('MapServer');

/**
 * Check if a service url is of type FeatureServer
 * @param {string} serviceUrl service url
 * @return {boolean} true if the service url is of type FeatureServer
 */
export const isFeatureServerUrl = (serviceUrl = '') => serviceUrl.includes('FeatureServer');

/**
 * Map of ESRI geometry types to GeoJSON geometry types
 */
const ESRI_GEOMETRY_TYPE_MAP = {
    esriGeometryPoint: 'Point',
    esriGeometryMultipoint: 'MultiPoint',
    esriGeometryPolyline: 'MultiLineString',
    esriGeometryPolygon: 'MultiPolygon',
    esriGeometryEnvelope: 'Polygon'
};

/**
 * Convert ESRI geometry type string to GeoJSON geometry type
 * @param {string} esriType ESRI geometry type
 * @return {string} GeoJSON geometry type, or 'GeometryCollection' if unknown
 */
export const esriGeometryTypeToGeoJSON = (esriType) => ESRI_GEOMETRY_TYPE_MAP[esriType] || 'GeometryCollection';

const ESRI_NUMERIC_FIELD_TYPES = [
    'esriFieldTypeOID',
    'esriFieldTypeSmallInteger',
    'esriFieldTypeInteger',
    'esriFieldTypeBigInteger',
    'esriFieldTypeSingle',
    'esriFieldTypeDouble'
];
const ESRI_STRING_FIELD_TYPES = [
    'esriFieldTypeString',
    'esriFieldTypeGUID',
    'esriFieldTypeGlobalID',
    'esriFieldTypeXML'
];

/**
 * Map an ESRI field type to primitive type
 * @param {string} esriFieldType ESRI field type
 * @return {'number'|'string'|null}
 */
export const esriFieldTypeToPrimitive = (esriFieldType) => {
    if (ESRI_NUMERIC_FIELD_TYPES.includes(esriFieldType)) {
        return 'number';
    }
    if (ESRI_STRING_FIELD_TYPES.includes(esriFieldType)) {
        return 'string';
    }
    return null;
};

/**
 * Build an attribute list from an ESRI FeatureService fields.
 * @param {Object[]} fields ESRI fields metadata
 * @return {Object[]} attributes with `attribute`, `label`, and `type`
 */
export const esriFieldsToAttributes = (fields = []) => {
    return fields
        .map((f) => {
            const type = esriFieldTypeToPrimitive(f?.type);
            if (!type) return null;
            return { attribute: f.name, label: f.alias || f.name, type };
        })
        .filter(Boolean);
};

/**
 * Return all the sub layers ids given a layer id and layers structure
 * @param {string|number} id identifier of the starting layer
 * @param {array} layers set the value of the cookie
 * @return {array} list of layer ids
 */
export const getLayerIds = (id, layers = []) => {
    if (!layers.length) {
        return [`${id}`];
    }
    const layer = layers.find(l => `${l.id}` === `${id}`);
    if (!layer) {
        return [`${id}`];
    }
    return [
        `${id}`,
        ...(layer.subLayerIds || []).map(subLayerId => getLayerIds(subLayerId, layers)).flat()
    ];
};
/**
 * Return all the queryable sub layers ids given a layer id and layers structure
 * @param {string|number} id identifier of the starting layer
 * @param {array} layers set the value of the cookie
 * @return {array} list of layer ids
 */
export const getQueryLayerIds = (id, layers = []) => {
    if (!layers.length) {
        return [`${id}`];
    }
    const layer = layers.find(l => `${l.id}` === `${id}`);
    if (!layer) {
        return [`${id}`];
    }
    return [
        // the query seems to work only if a layer has not sub layers
        ...(!layer?.subLayerIds ? [`${id}`] : []),
        ...(layer.subLayerIds || []).map(subLayerId => getQueryLayerIds(subLayerId, layers)).flat()
    ];
};
/**
 * Convert an ESRI to a GeoJSON geometry
 * @param {object} geometry esri geometry
 * @return {object} GeoJSON geometry or null
 */
const esriToGeoJSONGeometry = (geometry) => {
    if (!geometry) {
        return null;
    }
    if (geometry.x !== undefined && geometry.y !== undefined) {
        return {
            type: 'Point',
            coordinates: [geometry.x, geometry.y, geometry.z || 0]
        };
    }
    if (geometry.points) {
        return {
            type: 'MultiPoint',
            coordinates: geometry.points.map(([x, y, z]) => [x, y, z || 0])
        };
    }
    if (geometry.paths) {
        return {
            type: 'MultiLineString',
            coordinates: geometry.paths.map(path => path.map(([x, y, z]) => [x, y, z || 0]))
        };
    }
    if (geometry.rings) {
        return {
            type: 'Polygon',
            coordinates: geometry.rings.map(ring => ring.map(([x, y, z]) => [x, y, z || 0]))
        };
    }
    return null;
};
/**
 * Convert an ESRI to a GeoJSON feature
 * @param {object} feature esri feature
 * @return {object} GeoJSON feature
 */
export const esriToGeoJSONFeature = (feature = {}) => {
    return {
        type: 'Feature',
        properties: feature.attributes ?? {},
        geometry: esriToGeoJSONGeometry(feature.geometry)
    };
};

const ESRI_XSD_FIELD_TYPES = {
    esriFieldTypeOID: 'xsd:int',
    esriFieldTypeSmallInteger: 'xsd:int',
    esriFieldTypeInteger: 'xsd:int',
    esriFieldTypeBigInteger: 'xsd:long',
    esriFieldTypeSingle: 'xsd:double',
    esriFieldTypeDouble: 'xsd:double',
    esriFieldTypeString: 'xsd:string',
    esriFieldTypeGUID: 'xsd:string',
    esriFieldTypeGlobalID: 'xsd:string',
    esriFieldTypeXML: 'xsd:string',
    esriFieldTypeDate: 'xsd:date-time',
    esriFieldTypeDateOnly: 'xsd:date',
    esriFieldTypeTimeOnly: 'xsd:time',
    esriFieldTypeTimestampOffset: 'xsd:date-time'
};

/**
 * Map an ESRI field type to the schema type used by the feature type descriptions
 * @param {string} esriFieldType ESRI field type
 * @return {string} the `xsd:` type, undefined when the field has no representation
 */
export const esriFieldTypeToXsd = (esriFieldType) => ESRI_XSD_FIELD_TYPES[esriFieldType];

/**
 * Build a feature type description from the metadata of a FeatureServer layer
 * @param {object} [metadata={}] the layer metadata, with `fields` and `geometryType`
 * @param {string} [typeName] name of the feature type
 * @param {string} [geometryPropertyName='geometry'] name of the geometry property
 * @return {object} the feature type description
 */
export const esriLayerToFeatureType = (metadata = {}, typeName, geometryPropertyName = 'geometry') => {
    const geometryType = metadata.geometryType ? esriGeometryTypeToGeoJSON(metadata.geometryType) : undefined;
    const properties = (metadata.fields || []).reduce((acc, field) => {
        const type = esriFieldTypeToXsd(field?.type);
        if (!field?.name || !type) {
            return acc;
        }
        return [...acc, {
            name: field.name,
            nillable: field.nullable !== false,
            type,
            localType: type.replace('xsd:', '')
        }];
    }, []);
    return {
        featureTypes: [{
            typeName,
            properties: [
                ...(geometryType ? [{
                    name: geometryPropertyName,
                    nillable: true,
                    type: `xsd:${geometryType}`,
                    localType: geometryType
                }] : []),
                ...properties
            ]
        }]
    };
};

const quote = (value) => `'${`${value}`.replace(/'/g, "''")}'`;

const pad = (value) => `${value}`.padStart(2, '0');

// SQL-92 literal, in the UTC the service stores its dates in
const dateLiteral = (value) => {
    const date = value instanceof Date ? value : new Date(value);
    if (isNaN(date.getTime())) {
        return null;
    }
    const day = `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
    const time = `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}`;
    return `DATE '${day} ${time}'`;
};

// the comparison operators reach the grid only through the picker, hidden for this source
const fieldCondition = ({ attribute, value, type } = {}) => {
    if (!attribute) {
        return null;
    }
    if (type === 'date' || type === 'date-time' || type === 'time') {
        const date = dateLiteral(value?.startDate);
        return date ? `${attribute} = ${date}` : null;
    }
    if (value === undefined || value === null || value === '') {
        return null;
    }
    if (type === 'number' || type === 'int' || type === 'integer') {
        const number = parseFloat(value);
        return isNaN(number) ? null : `${attribute} = ${number}`;
    }
    return `UPPER(${attribute}) LIKE UPPER(${quote(`%${value}%`)})`;
};

const joinConditions = (conditions, logic) => {
    const parts = conditions.filter(Boolean);
    if (!parts.length) {
        return null;
    }
    if (parts.length === 1) {
        return parts[0];
    }
    return `(${parts.join(` ${logic === 'OR' ? 'OR' : 'AND'} `)})`;
};

/**
 * Translate the basic column filters of a filter object into an ArcGIS `where` clause,
 * ignoring the spatial and advanced ones
 * @param {object} [filterObj={}] the filter object, with `filterFields` and `groupFields`
 * @return {string} the `where` clause, `1=1` when nothing is filtered
 */
export const filterToWhere = (filterObj = {}) => {
    const { filterFields = [], groupFields = [] } = filterObj || {};
    if (!filterFields.length) {
        return '1=1';
    }
    const groups = filterFields.reduce((acc, field) => {
        const groupId = field?.groupId ?? 1;
        return { ...acc, [groupId]: [...(acc[groupId] || []), fieldCondition(field)] };
    }, {});
    const conditions = Object.keys(groups).map((groupId) => {
        const group = groupFields.find((g) => `${g?.id}` === `${groupId}`);
        return joinConditions(groups[groupId], group?.logic);
    });
    return joinConditions(conditions, 'AND') || '1=1';
};

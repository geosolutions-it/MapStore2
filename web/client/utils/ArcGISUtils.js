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

const FILTER_TYPES = {
    'xsd:int': 'number',
    'xsd:long': 'number',
    'xsd:double': 'number',
    'xsd:date': 'date',
    'xsd:date-time': 'date',
    'xsd:time': 'date'
};

/**
 * Types the filter literals of a FeatureServer layer are rendered against
 * @param {object[]} [fields=[]] ESRI fields metadata
 * @return {object} `{attributeName: 'number'|'string'|'date'}`
 */
export const esriFieldsToFilterTypes = (fields = []) => (fields || []).reduce((acc, field) => {
    const type = esriFieldTypeToXsd(field?.type);
    if (!field?.name || !type) {
        return acc;
    }
    return { ...acc, [field.name]: FILTER_TYPES[type] ?? 'string' };
}, {});

const GEOJSON_ESRI_GEOMETRY_TYPES = {
    Point: 'esriGeometryPoint',
    MultiPoint: 'esriGeometryMultipoint',
    LineString: 'esriGeometryPolyline',
    MultiLineString: 'esriGeometryPolyline',
    Polygon: 'esriGeometryPolygon',
    MultiPolygon: 'esriGeometryPolygon'
};

/**
 * ESRI geometry type of a GeoJSON geometry
 * @param {object} geometry GeoJSON geometry
 * @return {string} the ESRI geometry type, undefined when it has no representation
 */
export const geoJSONToEsriGeometryType = (geometry) => GEOJSON_ESRI_GEOMETRY_TYPES[geometry?.type];

// legacy web mercator codes a service does not know
const WKID_ALIASES = {
    900913: 3857,
    102113: 3857
};

const wkid = (projection = '') => {
    const [authority, code] = `${projection}`.split(':');
    if (`${authority}`.toUpperCase() !== 'EPSG') {
        return null;
    }
    const parsed = parseInt(code, 10);
    return isNaN(parsed) ? null : WKID_ALIASES[parsed] ?? parsed;
};

/**
 * Convert a GeoJSON geometry to the ESRI geometry a query request carries
 * @param {object} geometry GeoJSON geometry, with an optional `projection`
 * @return {object} the ESRI geometry, null when the type has no representation
 */
export const geoJSONToEsriGeometry = (geometry) => {
    const { type, coordinates, projection } = geometry || {};
    const spatialReference = wkid(projection) ? { spatialReference: { wkid: wkid(projection) } } : {};
    if (type === 'Point') {
        const [x, y] = coordinates || [];
        return { x, y, ...spatialReference };
    }
    if (type === 'MultiPoint') {
        return { points: coordinates, ...spatialReference };
    }
    if (type === 'LineString') {
        return { paths: [coordinates], ...spatialReference };
    }
    if (type === 'MultiLineString') {
        return { paths: coordinates, ...spatialReference };
    }
    if (type === 'Polygon') {
        return { rings: coordinates, ...spatialReference };
    }
    if (type === 'MultiPolygon') {
        return { rings: (coordinates || []).reduce((acc, polygon) => [...acc, ...polygon], []), ...spatialReference };
    }
    return null;
};

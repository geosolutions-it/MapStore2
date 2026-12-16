/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { isNil } from 'lodash';

import { geoJSONToEsriGeometry, geoJSONToEsriGeometryType } from '../ArcGISUtils';

/**
 * Build the query parameters of an ArcGIS Feature Service from a filter AST
 * @name ArcGISFilterBuilder
 * @memberof utils.arcgis
 */

export const UNSUPPORTED = 'ArcGISFilterUnsupported';

/**
 * Throw for a filter the ArcGIS query API cannot express
 * @param {string} message what cannot be expressed
 */
export const unsupportedFilter = (message) => {
    const error = new Error(message);
    error.code = UNSUPPORTED;
    throw error;
};

/**
 * Tell a filter the ArcGIS query API cannot express from a failure worth retrying
 * @param {Error} error the error
 * @returns {boolean} true for an unsupported filter
 */
export const isUnsupportedFilter = (error) => error?.code === UNSUPPORTED;


// the ESRI relation reads from the query geometry, the OGC one from the feature
const SPATIAL_RELATIONS = {
    intersects: 'esriSpatialRelIntersects',
    within: 'esriSpatialRelContains',
    contains: 'esriSpatialRelWithin'
};

const pad = (value) => `${value}`.padStart(2, '0');

const quote = (value) => `'${`${value}`.replace(/'/g, "''")}'`;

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

// a request carries one geometry, so a query lists the ones it intersects, resolved by object id
const query = (where = null, spatial = []) => ({
    where: where ?? null,
    spatial: [].concat(spatial ?? []).filter(Boolean)
});

const node = (queries) => ({ queries });

const hasSpatial = ({ queries }) => queries.some(({ spatial }) => spatial.length > 0);

// INCLUDE reaches the builder as an empty string
const matchesAll = (operand) => !operand?.queries
    || operand.queries.some(({ where, spatial }) => !where && !spatial.length);

const matchesNone = () => node([query('1=0')]);

const joinWhere = (a, b, logic) => a && b ? `(${a} ${logic} ${b})` : a || b || null;

const whereOf = ({ queries }) => queries
    .map(({ where }) => where)
    .reduce((acc, where) => joinWhere(acc, where, 'OR'), null);

const mergeAnd = (a, b) => query(joinWhere(a.where, b.where, 'AND'), [...a.spatial, ...b.spatial]);

const and = (...nodes) => {
    const operands = nodes.filter(Boolean);
    if (!operands.length) {
        return node([query()]);
    }
    return operands.reduce((acc, current) => node(acc.queries
        .reduce((queries, left) => [...queries, ...current.queries.map((right) => mergeAnd(left, right))], [])));
};

// an OR splits into several requests only when a geometry is involved, sql covers the rest
const or = (...operands) => {
    if (operands.some(matchesAll)) {
        return node([query()]);
    }
    if (!operands.some(hasSpatial)) {
        return node([query(operands.map(whereOf).reduce((acc, where) => joinWhere(acc, where, 'OR'), null))]);
    }
    return node(operands.reduce((queries, operand) => [...queries, ...operand.queries], []));
};

const not = (operand) => {
    if (matchesAll(operand)) {
        return matchesNone();
    }
    if (hasSpatial(operand)) {
        return unsupportedFilter('a geometry condition cannot be negated in an ArcGIS query');
    }
    const where = whereOf(operand);
    return node([query(where ? `NOT (${where})` : null)]);
};

const isProperty = (arg) => !isNil(arg?.property);

const argsOf = (args = []) => {
    const property = args.find(isProperty);
    const literal = args.find((arg) => arg && 'literal' in arg);
    return { property: property?.property, literal: literal?.literal };
};

/**
 * Create an ArcGIS filter builder
 * @param {object} [options]
 * @param {object} [options.fieldTypes={}] `{attributeName: 'number'|'string'|'date'}` to render literals with
 * @param {number} [options.defaultSR] `inSR` of the geometries without a projection
 * @returns {object} the builder
 */
const filterBuilder = ({ fieldTypes = {}, defaultSR = 4326 } = {}) => {
    const renderLiteral = (attribute, value) => {
        const type = fieldTypes[attribute];
        if (type === 'date') {
            return dateLiteral(value);
        }
        if (type === 'number') {
            const number = parseFloat(value);
            return isNaN(number) ? null : `${number}`;
        }
        return quote(value);
    };

    const comparison = (operator) => (...args) => {
        const { property, literal } = argsOf(args);
        if (!property) {
            return unsupportedFilter(`${operator} is supported on an attribute only`);
        }
        const rendered = renderLiteral(property, literal);
        // a literal the field cannot hold matches nothing, as it would in the database
        return isNil(rendered) ? matchesNone() : node([query(`${property} ${operator} ${rendered}`)]);
    };

    const likeOperation = (caseInsensitive) => (...args) => {
        const { property, literal } = argsOf(args);
        if (!property) {
            return unsupportedFilter('like is supported on an attribute only');
        }
        // cql keeps `*` when the value was written by hand
        const value = quote(`${literal}`.replace(/\*/g, '%'));
        return node([query(caseInsensitive
            ? `UPPER(${property}) LIKE UPPER(${value})`
            : `${property} LIKE ${value}`)]);
    };

    const spatialOperation = (operation) => (...args) => {
        const geometry = args.find((arg) => arg?.geometry)?.geometry;
        const esri = geoJSONToEsriGeometry(geometry);
        const geometryType = geoJSONToEsriGeometryType(geometry);
        if (!esri || !geometryType) {
            return unsupportedFilter(`${operation} needs a geometry`);
        }
        return node([query(null, {
            geometry: esri,
            geometryType,
            spatialRel: SPATIAL_RELATIONS[operation],
            inSR: esri?.spatialReference?.wkid ?? defaultSR
        })]);
    };

    const nor = (...nodes) => not(or(...nodes));

    return {
        and,
        or,
        not,
        nor,
        literal: (value) => ({ literal: value }),
        valueReference: (name) => ({ property: name }),
        property: (name) => ({ property: name }),
        geometry: (value) => ({ geometry: value }),
        func: (name, ...args) => ({ func: name, args }),
        operators: Object.keys(SPATIAL_RELATIONS),
        operations: {
            and,
            or,
            not,
            nor,
            equal: (...args) => {
                const nullCheck = args.find((arg) => arg?.func === 'isNull');
                if (nullCheck) {
                    // the cql writer renders a null check as `isNull(attribute)=true`
                    return node([query(`${nullCheck.args?.[0]?.property} IS NULL`)]);
                }
                return comparison('=')(...args);
            },
            notEqual: comparison('<>'),
            greater: comparison('>'),
            greaterOrEqual: comparison('>='),
            less: comparison('<'),
            lessOrEqual: comparison('<='),
            between: (...args) => {
                const property = args.find(isProperty)?.property;
                const [lower, upper] = args.filter((arg) => arg && 'literal' in arg).map(({ literal }) => literal);
                if (!property) {
                    return unsupportedFilter('between is supported on an attribute only');
                }
                const from = renderLiteral(property, lower);
                const to = renderLiteral(property, upper);
                return isNil(from) || isNil(to)
                    ? matchesNone()
                    : node([query(`${property} BETWEEN ${from} AND ${to}`)]);
            },
            like: likeOperation(false),
            ilike: likeOperation(true),
            isNull: (...args) => {
                const property = args.find(isProperty)?.property;
                return property ? node([query(`${property} IS NULL`)]) : unsupportedFilter('isNull needs an attribute');
            },
            intersects: spatialOperation('intersects'),
            within: spatialOperation('within'),
            contains: spatialOperation('contains'),
            bbox: () => unsupportedFilter('BBOX is not supported on ArcGIS layers'),
            dwithin: () => unsupportedFilter('DWITHIN is not supported on ArcGIS layers')
        }
    };
};

/**
 * Flatten a built filter into the parameter sets of the requests to union, `andSpatial` resolved by the caller through ids
 * @param {object} filter the result of a build
 * @returns {object[]} the parameter sets, each one a request
 */
export const toQueries = (filter) => (filter?.queries ?? [query()])
    .map(({ where, spatial }) => {
        const [first, ...rest] = spatial ?? [];
        return {
            where: where ?? '1=1',
            ...(first ?? {}),
            ...(rest.length ? { andSpatial: rest } : {})
        };
    });

export default filterBuilder;

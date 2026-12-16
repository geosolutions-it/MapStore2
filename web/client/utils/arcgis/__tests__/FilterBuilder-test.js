/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import expect from 'expect';

import filterBuilder, { toQueries, UNSUPPORTED } from '../FilterBuilder';
import fromObject from '../../ogc/Filter/fromObject';
import { read } from '../../ogc/Filter/CQL/parser';

const FIELD_TYPES = { POP: 'number', NAME: 'string', CREATED: 'date' };

const build = (cql, options = { fieldTypes: FIELD_TYPES }) =>
    toQueries(fromObject(filterBuilder(options))(read(cql)));

const POLYGON = 'POLYGON((0 0,1 0,1 1,0 0))';

describe('ArcGIS FilterBuilder attribute conditions', () => {
    it('renders a number against the field type, the filter carrying it as a string', () => {
        expect(build(`"POP" > '10'`)).toEqual([{ where: 'POP > 10' }]);
        expect(build(`"POP" > 10`)).toEqual([{ where: 'POP > 10' }]);
    });
    it('quotes a string and escapes its quotes', () => {
        expect(build(`"NAME" = 'l''aquila'`)).toEqual([{ where: "NAME = 'l''aquila'" }]);
    });
    it('renders a date as a sql date literal in utc', () => {
        expect(build(`"CREATED" >= '2026-01-02T03:04:05.000Z'`))
            .toEqual([{ where: "CREATED >= DATE '2026-01-02 03:04:05'" }]);
    });
    it('translates every comparison operator', () => {
        expect(build(`"POP" = 1`)).toEqual([{ where: 'POP = 1' }]);
        expect(build(`"POP" <> 1`)).toEqual([{ where: 'POP <> 1' }]);
        expect(build(`"POP" < 1`)).toEqual([{ where: 'POP < 1' }]);
        expect(build(`"POP" <= 1`)).toEqual([{ where: 'POP <= 1' }]);
        expect(build(`"POP" >= 1`)).toEqual([{ where: 'POP >= 1' }]);
    });
    it('translates a range to a between', () => {
        expect(build(`"POP" BETWEEN '1' AND '5'`)).toEqual([{ where: 'POP BETWEEN 1 AND 5' }]);
    });
    it('translates both null check forms, the cql writer using the function one', () => {
        expect(build(`"NAME" IS NULL`)).toEqual([{ where: 'NAME IS NULL' }]);
        expect(build(`isNull("NAME")=true`)).toEqual([{ where: 'NAME IS NULL' }]);
    });
    it('translates a case insensitive like, normalised from the cql function form', () => {
        expect(build(`strToLowerCase("NAME") LIKE '%rome%'`))
            .toEqual([{ where: "UPPER(NAME) LIKE UPPER('%rome%')" }]);
    });
    it('translates a case sensitive like', () => {
        expect(build(`"NAME" LIKE '%rome%'`)).toEqual([{ where: "NAME LIKE '%rome%'" }]);
    });
    it('matches nothing for a literal the field type cannot hold', () => {
        expect(build(`"POP" = 'abc'`)).toEqual([{ where: '1=0' }]);
        expect(build(`"POP" BETWEEN 'a' AND '5'`)).toEqual([{ where: '1=0' }]);
        expect(build(`"CREATED" = 'not a date'`)).toEqual([{ where: '1=0' }]);
    });
    it('keeps an OR as wide as its operands when one cannot hold its literal', () => {
        expect(build(`"NAME" = 'x' OR "POP" = 'abc'`)).toEqual([{ where: "(NAME = 'x' OR 1=0)" }]);
        expect(build(`NOT ("POP" = 'abc')`)).toEqual([{ where: 'NOT (1=0)' }]);
    });
    it('matches everything for an OR holding a condition that matches everything', () => {
        const fb = filterBuilder({ fieldTypes: FIELD_TYPES });
        const name = fb.operations.equal(fb.property('NAME'), fb.literal('x'));
        const area = fb.operations.intersects(fb.property('g'), fb.geometry({ type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] }));
        expect(toQueries(fb.or(name, ''))).toEqual([{ where: '1=1' }]);
        expect(toQueries(fb.or(area, fb.and()))).toEqual([{ where: '1=1' }]);
    });
    it('matches nothing for the negation of a condition that matches everything', () => {
        const fb = filterBuilder();
        expect(toQueries(fb.not(''))).toEqual([{ where: '1=0' }]);
        expect(toQueries(fb.not(fb.and()))).toEqual([{ where: '1=0' }]);
    });
    it('falls back to a quoted literal for an attribute with no declared type', () => {
        expect(build(`"OTHER" = 'x'`, {})).toEqual([{ where: "OTHER = 'x'" }]);
    });
});

describe('ArcGIS FilterBuilder spatial conditions', () => {
    it('puts a geometry in the request parameters, not in the where clause', () => {
        expect(build(`INTERSECTS("geom",${POLYGON})`)).toEqual([{
            where: '1=1',
            geometry: { rings: [[[0, 0], [1, 0], [1, 1], [0, 0]]] },
            geometryType: 'esriGeometryPolygon',
            spatialRel: 'esriSpatialRelIntersects',
            inSR: 4326
        }]);
    });
    it('maps the spatial relations', () => {
        expect(build(`WITHIN("geom",${POLYGON})`)[0].spatialRel).toBe('esriSpatialRelContains');
        expect(build(`CONTAINS("geom",${POLYGON})`)[0].spatialRel).toBe('esriSpatialRelWithin');
    });
    it('carries the projection of the geometry as the input spatial reference', () => {
        const [params] = build(`INTERSECTS("geom",SRID=3857;${POLYGON})`);
        expect(params.inSR).toBe(3857);
        expect(params.geometry.spatialReference).toEqual({ wkid: 3857 });
    });
});

describe('ArcGIS FilterBuilder query algebra', () => {
    it('keeps an attribute AND in a single query', () => {
        expect(build(`"POP" = 1 AND "NAME" = 'a'`)).toEqual([{ where: "(POP = 1 AND NAME = 'a')" }]);
    });
    it('keeps an attribute OR in a single query, sql covering it', () => {
        expect(build(`"POP" = 1 OR "NAME" = 'a'`)).toEqual([{ where: "(POP = 1 OR NAME = 'a')" }]);
    });
    it('merges an attribute AND a geometry into one query', () => {
        const queries = build(`"POP" = 1 AND INTERSECTS("geom",${POLYGON})`);
        expect(queries.length).toBe(1);
        expect(queries[0].where).toBe('POP = 1');
        expect(queries[0].geometryType).toBe('esriGeometryPolygon');
    });
    it('splits an OR carrying a geometry into one query per branch', () => {
        const queries = build(`"POP" = 1 OR INTERSECTS("geom",${POLYGON})`);
        expect(queries.length).toBe(2);
        expect(queries[0]).toEqual({ where: 'POP = 1' });
        expect(queries[1].where).toBe('1=1');
        expect(queries[1].geometryType).toBe('esriGeometryPolygon');
    });
    it('negates an attribute condition', () => {
        expect(build(`NOT ("POP" = 1)`)).toEqual([{ where: 'NOT (POP = 1)' }]);
    });
    it('keeps two geometries of a condition apart, a request carrying a single one', () => {
        const queries = build(`INTERSECTS("g",${POLYGON}) AND WITHIN("g",${POLYGON})`);
        expect(queries.length).toBe(1);
        expect(queries[0].spatialRel).toBe('esriSpatialRelIntersects');
        expect(queries[0].andSpatial.length).toBe(1);
        expect(queries[0].andSpatial[0].spatialRel).toBe('esriSpatialRelContains');
    });
    it('carries the shared attribute condition of an intersection of geometries', () => {
        const queries = build(`"POP" = 1 AND INTERSECTS("g",${POLYGON}) AND WITHIN("g",${POLYGON})`);
        expect(queries.length).toBe(1);
        expect(queries[0].where).toBe('POP = 1');
        expect(queries[0].andSpatial.length).toBe(1);
    });
    it('leaves a single geometry without an intersection to resolve', () => {
        const queries = build(`INTERSECTS("g",${POLYGON})`);
        expect(queries.length).toBe(1);
        expect(queries[0].andSpatial).toBe(undefined);
    });
    it('rejects a negated geometry, the service having no such relation', () => {
        try {
            build(`NOT (INTERSECTS("g",${POLYGON}))`);
            expect(false).toBe(true);
        } catch (e) {
            expect(e.code).toBe(UNSUPPORTED);
        }
    });
    it('rejects BBOX and DWITHIN as unsupported', () => {
        const { operations } = filterBuilder();
        [operations.bbox, operations.dwithin].forEach((operation) => {
            try {
                operation();
                expect(false).toBe(true);
            } catch (e) {
                expect(e.code).toBe(UNSUPPORTED);
            }
        });
    });
    it('matches everything when there is nothing to filter', () => {
        expect(toQueries()).toEqual([{ where: '1=1' }]);
    });
});

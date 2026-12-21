/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */
import expect from 'expect';
import mapstoreQueryPanel from '../mapstoreQueryPanel';
import { getConverter } from '../index';

const spatialFilter = {
    id: 'viewport',
    format: 'mapstore-query-panel',
    version: '1.0.0',
    spatialField: {
        attribute: 'the_geom',
        method: 'Rectangle',
        operation: 'INTERSECTS',
        geometry: {
            type: 'Polygon',
            projection: 'EPSG:3857',
            coordinates: [[[0, 0], [0, 1], [1, 1], [1, 0], [0, 0]]]
        }
    }
};

describe('mapstore-query-panel converter', () => {
    it('is registered for cql and ogc', () => {
        expect(getConverter('mapstore-query-panel', 'cql')).toBe(mapstoreQueryPanel.cql);
        expect(getConverter('mapstore-query-panel', 'ogc')).toBe(mapstoreQueryPanel.ogc);
    });
    it('converts a spatial field to cql', () => {
        const cql = mapstoreQueryPanel.cql(spatialFilter);
        expect(cql.indexOf('INTERSECTS("the_geom",SRID=3857;Polygon((0 0, 0 1, 1 1, 1 0, 0 0)))')).toNotBe(-1);
    });
    it('converts a spatial field to ogc in the namespace of the request', () => {
        const ogc = mapstoreQueryPanel.ogc(spatialFilter, { filterNS: 'fes', wfsVersion: '2.0.0' });
        expect(ogc.indexOf('<fes:Intersects>')).toBe(0);
        expect(ogc.indexOf('srsName="EPSG:3857"')).toNotBe(-1);
    });
    it('joins several parts with And in ogc', () => {
        const ogc = mapstoreQueryPanel.ogc({
            ...spatialFilter,
            groupFields: [{ id: 1, logic: 'OR', index: 0 }],
            filterFields: [{ attribute: 'NAME', operator: '=', value: 'a', type: 'string', groupId: 1 }]
        }, { filterNS: 'ogc', wfsVersion: '1.1.0' });
        expect(ogc.indexOf('<ogc:And>')).toBe(0);
        expect(ogc.indexOf('<ogc:Intersects>')).toNotBe(-1);
        expect(ogc.indexOf('<ogc:PropertyIsEqualTo>')).toNotBe(-1);
    });
    it('converts nothing to an empty array', () => {
        expect(mapstoreQueryPanel.cql({ format: 'mapstore-query-panel' })).toEqual([]);
        expect(mapstoreQueryPanel.ogc({ format: 'mapstore-query-panel' })).toEqual([]);
    });
});

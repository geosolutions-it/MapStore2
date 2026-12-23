/**
 * Copyright 2015, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */
import React from 'react';
import ReactDOM from 'react-dom';
import expect from 'expect';
import OpenlayersLayer from '../Layer';
import { waitFor } from '@testing-library/react';
import Layers from '../../../../utils/openlayers/Layers';
import '../plugins/OSMLayer';
import '../plugins/WMSLayer';
import '../plugins/WMTSLayer';
import '../plugins/GoogleLayer';
import '../plugins/MapQuest';
import '../plugins/VectorLayer';
import '../plugins/GraticuleLayer';
import '../plugins/OverlayLayer';
import '../plugins/TMSLayer';
import '../plugins/WFSLayer';
import '../plugins/ElevationLayer';
import '../plugins/ArcGISLayer';
import '../plugins/ArcGISFeatureLayer';
import '../plugins/COGLayer';
import {
    invalidateCappedLoadExtents,
    isMeaningfulCappedExtentRefinement,
    registerCappedLoadExtent
} from '../plugins/FlatGeobufLayer';

import {
    setStore,
    setCredentials
} from '../../../../utils/SecurityUtils';
import ConfigUtils from '../../../../utils/ConfigUtils';
import { ServerTypes } from '../../../../utils/LayersUtils';
import { addElevationTile, getElevationKey } from '../../../../utils/ElevationUtils';


import { Map, View } from 'ol';
import ImageState from 'ol/ImageState';
import TileState from 'ol/TileState';
import VectorSource from 'ol/source/Vector';
import { defaults as defaultControls } from 'ol/control';

import axios from "../../../../libs/ajax";
import MockAdapter from "axios-mock-adapter";
import {get, transform} from 'ol/proj';
import { register } from 'ol/proj/proj4';
import proj4 from 'proj4';
import { getResolutions } from '../../../../utils/MapUtils';

let mockAxios;

const sampleTileMatrixConfig900913 = {
    "matrixIds": {
        'EPSG:900913': [
            {
                identifier: "EPSG:900913:0",
                ranges: {
                    cols: { min: "0", max: "0" },
                    rows: { min: "0", max: "0" }
                }

            },
            {
                identifier: "EPSG:900913:1",
                ranges: {
                    cols: { min: "0", max: "1" },
                    rows: { min: "0", max: "1" }
                }

            },
            {
                identifier: "EPSG:900913:2",
                ranges: {
                    cols: { min: "0", max: "3" },
                    rows: { min: "1", max: "2" }
                }

            }
        ]

    },

    "tileMatrixSet": [
        {
            "TileMatrix": [
                {
                    "MatrixHeight": "1",
                    "MatrixWidth": "1",
                    "ScaleDenominator": "5.590822639508929E8",
                    "TileHeight": "512",
                    "TileWidth": "256",
                    "TopLeftCorner": "-2.003750834E7 2.0037508E7",
                    "ows:Identifier": "EPSG:900913:0"
                },
                {
                    "MatrixHeight": "2",
                    "MatrixWidth": "2",
                    "ScaleDenominator": "2.7954113197544646E8",
                    "TileHeight": "512",
                    "TileWidth": "256",
                    "TopLeftCorner": "-2.003750834E7 2.0037508E7",
                    "ows:Identifier": "EPSG:900913:1"
                },
                {
                    "MatrixHeight": "4",
                    "MatrixWidth": "4",
                    "ScaleDenominator": "1.3977056598772323E8",
                    "TileHeight": "512",
                    "TileWidth": "256",
                    "TopLeftCorner": "-2.003750834E7 2.0037508E7",
                    "ows:Identifier": "EPSG:900913:2"
                }
            ],
            "ows:Identifier": "EPSG:900913",
            "ows:SupportedCRS": "urn:ogc:def:crs:EPSG:900913"
        }
    ]
};

const lowResGridset = {
    "matrixIds": {
        'SPHMERC_900913_CoFi': [
            {
                identifier: "SPHMERC_900913_CoFi:0",
                ranges: {
                    cols: { min: "0", max: "0" },
                    rows: { min: "0", max: "0" }
                }

            },
            {
                identifier: "SPHMERC_900913_CoFi:1",
                ranges: {
                    cols: { min: "0", max: "1" },
                    rows: { min: "0", max: "1" }
                }

            }
        ]

    },
    "tileMatrixSet": [
        {
            "ows:Identifier": "SPHMERC_900913_CoFi",
            "ows:SupportedCRS": "urn:ogc:def:crs:EPSG::900913",
            "TileMatrix": [
                {
                    "ows:Abstract": "The grid was not well-defined, the scale therefore assumes 1m per map unit.",
                    "ows:Identifier": "SPHMERC_900913_CoFi:0",
                    "ScaleDenominator": "272989.38669477194",
                    "TopLeftCorner": "1232776.0 5459439.0",
                    "TileWidth": "256",
                    "TileHeight": "256",
                    "MatrixWidth": "2",
                    "MatrixHeight": "2"
                },
                {
                    "ows:Abstract": "The grid was not well-defined, the scale therefore assumes 1m per map unit.",
                    "ows:Identifier": "SPHMERC_900913_CoFi:1",
                    "ScaleDenominator": "136494.69334738597",
                    "TopLeftCorner": "1232776.0 5449655.0",
                    "TileWidth": "256",
                    "TileHeight": "256",
                    "MatrixWidth": "4",
                    "MatrixHeight": "3"
                }
            ]
        }
    ]
};

describe('Openlayers layer', () => {
    document.body.innerHTML = '<div id="map"></div>';
    let map;

    beforeEach(() => {
        mockAxios = new MockAdapter(axios);
        document.body.innerHTML = '<div id="map" style="width:200px;height:200px;"></div><div id="container"></div>';
        map = new Map({
            layers: [
            ],
            controls: defaultControls({
                attributionOptions: {
                    collapsible: false
                }
            }),
            target: 'map',
            view: new View({
                center: [0, 0],
                zoom: 5
            })
        });
    });

    afterEach(() => {
        mockAxios.restore();
        map.setTarget(null);
        document.body.innerHTML = '';
    });
    it('missing layer', () => {
        var source = {
            "P_TYPE": "wrong ptype key"
        };
        // create layers
        var layer = ReactDOM.render(
            <OpenlayersLayer source={source}
                map={map}/>, document.getElementById("container"));

        expect(layer).toBeTruthy();
        // count layers
        expect(map.getLayers().getLength()).toBe(0);
    });

    it('creates a unknown source layer', () => {
        var options = {
            "name": "FAKE"
        };
        var source = {
            "ptype": "FAKE",
            "url": "http://sample.server/geoserver/wms"
        };
        // create layers
        var layer = ReactDOM.render(
            <OpenlayersLayer source={source}
                options={options} map={map}/>, document.getElementById("container"));

        expect(layer).toBeTruthy();
        // count layers
        // count layers
        expect(map.getLayers().getLength()).toBe(0);
    });

    it('creates source with missing ptype', () => {
        var options = {
            "name": "FAKE"
        };
        var source = {
            "P_TYPE": "wrong ptype key"
        };
        // create layers
        var layer = ReactDOM.render(
            <OpenlayersLayer source={source}
                options={options} map={map}/>, document.getElementById("container"));

        expect(layer).toBeTruthy();
        // count layers
        expect(map.getLayers().getLength()).toBe(0);
    });
    it('creates a osm layer for openlayers map', () => {
        var options = {};
        // create layers
        var layer = ReactDOM.render(
            <OpenlayersLayer type="osm"
                options={options} map={map}/>, document.getElementById("container"));

        expect(layer).toBeTruthy();
        // count layers
        expect(map.getLayers().getLength()).toBe(1);
    });
    it('creates a osm layer for openlayers map', () => {
        var options = {
            "source": "osm",
            "title": "Open Street Map",
            "name": "mapnik",
            "group": "background"
        };
        // create layer
        var layer = ReactDOM.render(
            <OpenlayersLayer type="osm"
                options={options} map={map}/>, document.getElementById("container"));

        expect(layer).toBeTruthy();
        // count layers
        expect(map.getLayers().getLength()).toBe(1);
    });

    it('creates a wms layer for openlayers map', () => {
        var options = {
            "type": "wms",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            "url": "http://sample.server/geoserver/wms"
        };
        // create layers
        var layer = ReactDOM.render(
            <OpenlayersLayer type="wms"
                options={options} map={map}/>, document.getElementById("container"));


        expect(layer).toBeTruthy();
        // count layers
        expect(map.getLayers().getLength()).toBe(1);
        expect(map.getLayers().item(0).getSource().urls.length).toBe(1);
        expect(map.getLayers().item(0).getSource().getAttributions()).toBeFalsy();
    });
    it('creates a single tile wms layer for openlayers map with long url', (done) => {

        let options = {
            "type": "wms",
            "visibility": true,
            "maxLengthUrl": 2000,
            "singleTile": true,
            "name": "long:layerName",
            "group": "groupname",
            "format": "image/png",
            "params": {
                "CQL_FILTER": 'age=93.9 AND (INTERSECTS("the_geom",SRID=3857;Polygon((-11533148.77274199 4642479.349928465, -11534311.330457991 4679472.5362776555, -11537794.415521812 4716319.727420906, -11543584.281787973 4752875.504328652, -11551658.079299463 4788995.598050187, -11561983.944466071 4824537.459077292, -11574521.125815421 4859360.819922024, -11589220.144820424 4893328.248688412, -11606022.991168408 4926305.6914533535, -11624863.351701329 4958163.001316219, -11645666.872123504 4988774.4520291975, -11668351.450444052 5018019.234181368, -11692827.56099594 5045781.931978245, -11718998.60775289 5071952.978735196, -11746761.305549767 5096429.089287084, -11776006.087701939 5119113.667607632, -11806617.538414918 5139917.188029807, -11838474.848277781 5158757.548562728, -11871452.291042725 5175560.394910712, -11905419.719809111 5190259.413915714, -11940243.080653844 5202796.595265065, -11975784.94168095 5213122.460431673, -12011905.035402484 5221196.257943163, -12048460.81231023 5226986.124209325, -12085308.00345348 5230469.209273145, -12122301.18980267 5231631.766989145, -12159294.376151862 5230469.209273145, -12196141.567295112 5226986.124209325, -12232697.344202857 5221196.257943163, -12268817.437924393 5213122.460431673, -12304359.298951497 5202796.595265065, -12339182.65979623 5190259.413915714, -12373150.088562617 5175560.394910712, -12406127.53132756 5158757.548562728, -12437984.841190424 5139917.188029807, -12468596.291903403 5119113.667607632, -12497841.074055575 5096429.089287084, -12525603.771852452 5071952.978735196, -12551774.818609402 5045781.931978245, -12576250.92916129 5018019.234181368, -12598935.507481838 4988774.4520291975, -12619739.027904013 4958163.001316219, -12638579.388436934 4926305.6914533535, -12655382.234784918 4893328.248688412, -12670081.25378992 4859360.819922024, -12682618.43513927 4824537.459077292, -12692944.300305879 4788995.598050187, -12701018.097817369 4752875.504328652, -12706807.96408353 4716319.727420906, -12710291.04914735 4679472.5362776555, -12711453.606863352 4642479.349928465, -12710291.04914735 4605486.163579274, -12706807.96408353 4568638.972436024, -12701018.097817369 4532083.195528277, -12692944.300305879 4495963.101806743, -12682618.43513927 4460421.240779637, -12670081.25378992 4425597.879934905, -12655382.234784918 4391630.4511685185, -12638579.388436934 4358653.008403576, -12619739.027904013 4326795.698540711, -12598935.507481838 4296184.247827733, -12576250.92916129 4266939.465675562, -12551774.818609402 4239176.767878684, -12525603.771852452 4213005.721121733, -12497841.074055573 4188529.6105698454, -12468596.291903403 4165845.0322492975, -12437984.841190424 4145041.511827122, -12406127.53132756 4126201.151294202, -12373150.088562617 4109398.3049462177, -12339182.65979623 4094699.2859412157, -12304359.298951497 4082162.104591864, -12268817.437924393 4071836.239425257, -12232697.344202857 4063762.441913767, -12196141.567295112 4057972.5756476047, -12159294.376151862 4054489.490583785, -12122301.18980267 4053326.932867784, -12085308.00345348 4054489.490583785, -12048460.81231023 4057972.5756476047, -12011905.035402484 4063762.441913767, -11975784.94168095 4071836.239425257, -11940243.080653844 4082162.104591864, -11905419.719809111 4094699.285941215, -11871452.291042725 4109398.3049462177, -11838474.848277781 4126201.151294202, -11806617.538414918 4145041.5118271224, -11776006.087701939 4165845.032249297, -11746761.305549769 4188529.6105698454, -11718998.607752891 4213005.721121733, -11692827.56099594 4239176.767878684, -11668351.450444052 4266939.465675562, -11645666.872123504 4296184.247827732, -11624863.351701329 4326795.698540711, -11606022.991168408 4358653.008403575, -11589220.144820424 4391630.451168518, -11574521.125815421 4425597.879934905, -11561983.944466071 4460421.240779637, -11551658.079299463 4495963.101806742, -11543584.281787973 4532083.195528277, -11537794.415521812 4568638.972436024, -11534311.330457991 4605486.163579274, -11533148.77274199 4642479.349928465))))'
            },
            "url": 'https://sample.com/geoserver/wms?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&FORMAT=image%2Fvnd.jpeg-png8&TRANSPARENT=true&LAYERS=workspace%3Agdy_pet_sys&STYLES=&SRS=EPSG%3A4326&CRS=EPSG%3A4326&TILED=false&authkey=9cf6ff4e-2529-40cb-9ff8-f142c550b579&WIDTH=1410&HEIGHT=497&BBOX=17.68798828125%2C-78.2666015625%2C39.52880859375%2C-16.3037109375'
        };
        mockAxios.onPost().reply(() => {
            expect(true).toBeTruthy();
            done();
            return [200, {data: {}}, {"content-type": "image/png"}];
        });
        const layer = ReactDOM.render(
            <OpenlayersLayer
                type="wms"
                options={options}
                map={map}/>,
            document.getElementById("container")
        );
        expect(layer).toBeTruthy();
        expect(map.getLayers().getLength()).toBe(1);
    });
    it('render wms singleTile layer with error', (done) => {
        mockAxios.onGet().reply(r => {
            expect(r.url.indexOf('SAMPLE_URL') >= 0 ).toBeTruthy();
            return [200, "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n" +
            "<ows:ExceptionReport xmlns:xsi=\"http://www.w3.org/2001/XMLSchema-instance\">\n" +
            "  <ows:Exception exceptionCode=\"InvalidParameterValue\" locator=\"srsname\">\n" +
            "    <ows:ExceptionText>msWFSGetFeature(): WFS server error. Invalid GetFeature Request</ows:ExceptionText>\n" +
            "  </ows:Exception>\n" +
            "</ows:ExceptionReport>"];
        });
        const options = {
            type: 'wms',
            visibility: true,
            singleTile: true,
            url: 'SAMPLE_URL',
            name: 'osm:vector_tile'
        };
        const layer = ReactDOM.render(<OpenlayersLayer
            type="wms"
            options={{
                ...options
            }}
            map={map} />, document.getElementById("container"));
        expect(layer.layer.getSource()).toBeTruthy();
        layer.layer.getSource().on('imageloaderror', (e)=> {
            setTimeout(() => {
                expect(e).toBeTruthy();
                done();
            }, 200);
        });
    });
    it('render wms singleTile layer with error does not request a spurious "null" url', (done) => {
        ConfigUtils.setConfigProp('requestsConfigurationRules', [{
            urlPattern: '.*\\/geoserver.*',
            headers: {
                Authorization: 'Bearer ${securityToken}'
            }
        }]);
        setStore({
            getState: () => ({
                security: {
                    token: "########-####-####-####-###########"
                }
            })
        });
        let request;
        mockAxios.onGet().reply((r) => {
            request = r;
            return [200, new Blob(["<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n" +
            "<ows:ExceptionReport xmlns:ows=\"http://www.opengis.net/ows\">\n" +
            "  <ows:Exception exceptionCode=\"InvalidParameterValue\" locator=\"srsname\">\n" +
            "    <ows:ExceptionText>WMS server error. Invalid GetMap Request</ows:ExceptionText>\n" +
            "  </ows:Exception>\n" +
            "</ows:ExceptionReport>"], {type: 'text/xml'})];
        });
        const options = {
            type: 'wms',
            visibility: true,
            singleTile: true,
            url: '/geoserver/wms',
            name: 'ws:layer'
        };
        const layer = ReactDOM.render(<OpenlayersLayer
            type="wms"
            options={{
                ...options
            }}
            map={map}
            securityToken="########-####-####-####-###########" />, document.getElementById("container"));
        ConfigUtils.setConfigProp('requestsConfigurationRules', undefined);
        expect(layer.layer.getSource()).toBeTruthy();
        layer.layer.getSource().once('imageloaderror', (e) => {
            // the custom load function must have been used, so the exception comes from the OGC response
            expect(request).toBeTruthy();
            expect(request.headers.Authorization).toBe('Bearer ########-####-####-####-###########');
            // ol/Image has no setState, the error state must be notified anyway
            expect(e.image.getState()).toBe(ImageState.ERROR);
            // the error handler must not set img.src = null, which the DOM coerces
            // to the literal string "null" and resolves into a spurious request
            const img = e.image.getImage();
            expect(img.getAttribute('src') === 'null' || (img.src || '').endsWith('/null')).toBe(false);
            done();
        });
    });
    it('render wms tiled layer with error does not request a spurious "null" url', (done) => {
        ConfigUtils.setConfigProp('requestsConfigurationRules', [{
            urlPattern: '.*\\/geoserver.*',
            headers: {
                Authorization: 'Bearer ${securityToken}'
            }
        }]);
        setStore({
            getState: () => ({
                security: {
                    token: "########-####-####-####-###########"
                }
            })
        });
        let request;
        mockAxios.onGet().reply((r) => {
            request = r;
            return [200, new Blob(["<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n" +
            "<ows:ExceptionReport xmlns:ows=\"http://www.opengis.net/ows\">\n" +
            "  <ows:Exception exceptionCode=\"InvalidParameterValue\" locator=\"srsname\">\n" +
            "    <ows:ExceptionText>WMS server error. Invalid GetMap Request</ows:ExceptionText>\n" +
            "  </ows:Exception>\n" +
            "</ows:ExceptionReport>"], {type: 'text/xml'})];
        });
        const options = {
            type: 'wms',
            visibility: true,
            singleTile: false,
            url: '/geoserver/wms',
            name: 'ws:tiled_layer'
        };
        const layer = ReactDOM.render(<OpenlayersLayer
            type="wms"
            options={{
                ...options
            }}
            map={map}
            securityToken="########-####-####-####-###########" />, document.getElementById("container"));
        ConfigUtils.setConfigProp('requestsConfigurationRules', undefined);
        expect(layer.layer.getSource()).toBeTruthy();
        layer.layer.getSource().once('tileloaderror', (e) => {
            // the custom load function must have been used, so the exception comes from the OGC response
            expect(request).toBeTruthy();
            expect(request.headers.Authorization).toBe('Bearer ########-####-####-####-###########');
            expect(e.tile.getState()).toBe(TileState.ERROR);
            // the error handler must not set img.src = null, which the DOM coerces
            // to the literal string "null" and resolves into a spurious request
            const img = e.tile.getImage();
            expect(img.getAttribute('src') === 'null' || (img.src || '').endsWith('/null')).toBe(false);
            done();
        });
    });
    [true, false].forEach((singleTile) => {
        it(`wms layer with singleTile ${singleTile} is not recreated when the security token sent in headers changes`, (done) => {
            ConfigUtils.setConfigProp('requestsConfigurationRules', [{
                urlPattern: '.*\\/geoserver.*',
                headers: {
                    Authorization: 'Bearer ${securityToken}'
                }
            }]);
            const options = {
                type: 'wms',
                visibility: true,
                singleTile,
                url: '/geoserver/wms',
                name: 'ws:layer'
            };
            let layer = ReactDOM.render(<OpenlayersLayer
                type="wms"
                options={options}
                map={map}
                securityToken="old-token" />, document.getElementById("container"));
            const olLayer = layer.layer;
            layer = ReactDOM.render(<OpenlayersLayer
                type="wms"
                options={options}
                map={map}
                securityToken="new-token" />, document.getElementById("container"));
            ConfigUtils.setConfigProp('requestsConfigurationRules', undefined);
            expect(layer.layer).toBe(olLayer);
            expect(map.getLayers().getLength()).toBe(1);
            mockAxios.onGet().reply((request) => {
                try {
                    expect(request.headers.Authorization).toBe('Bearer new-token');
                    done();
                } catch (e) {
                    done(e);
                }
                return [200, new Blob([''], {type: 'image/png'})];
            });
            const source = olLayer.getSource();
            const load = singleTile ? source.getImageLoadFunction() : source.getTileLoadFunction();
            load({ getImage: () => new Image(), setState: () => {}, changed: () => {} }, '/geoserver/wms?SERVICE=WMS&REQUEST=GetMap');
        });
    });
    it('creates a tiled wms layer for openlayers map with long url', (done) => {
        let options = {
            "type": "wms",
            "visibility": true,
            "singleTile": false,
            "tiled": true,
            "maxLengthUrl": 2000,
            "name": "long:layerName",
            "group": "groupname",
            "format": "image/png",
            "params": {
                "CQL_FILTER": 'age=93.9 AND (INTERSECTS("the_geom",SRID=3857;Polygon((-11533148.77274199 4642479.349928465, -11534311.330457991 4679472.5362776555, -11537794.415521812 4716319.727420906, -11543584.281787973 4752875.504328652, -11551658.079299463 4788995.598050187, -11561983.944466071 4824537.459077292, -11574521.125815421 4859360.819922024, -11589220.144820424 4893328.248688412, -11606022.991168408 4926305.6914533535, -11624863.351701329 4958163.001316219, -11645666.872123504 4988774.4520291975, -11668351.450444052 5018019.234181368, -11692827.56099594 5045781.931978245, -11718998.60775289 5071952.978735196, -11746761.305549767 5096429.089287084, -11776006.087701939 5119113.667607632, -11806617.538414918 5139917.188029807, -11838474.848277781 5158757.548562728, -11871452.291042725 5175560.394910712, -11905419.719809111 5190259.413915714, -11940243.080653844 5202796.595265065, -11975784.94168095 5213122.460431673, -12011905.035402484 5221196.257943163, -12048460.81231023 5226986.124209325, -12085308.00345348 5230469.209273145, -12122301.18980267 5231631.766989145, -12159294.376151862 5230469.209273145, -12196141.567295112 5226986.124209325, -12232697.344202857 5221196.257943163, -12268817.437924393 5213122.460431673, -12304359.298951497 5202796.595265065, -12339182.65979623 5190259.413915714, -12373150.088562617 5175560.394910712, -12406127.53132756 5158757.548562728, -12437984.841190424 5139917.188029807, -12468596.291903403 5119113.667607632, -12497841.074055575 5096429.089287084, -12525603.771852452 5071952.978735196, -12551774.818609402 5045781.931978245, -12576250.92916129 5018019.234181368, -12598935.507481838 4988774.4520291975, -12619739.027904013 4958163.001316219, -12638579.388436934 4926305.6914533535, -12655382.234784918 4893328.248688412, -12670081.25378992 4859360.819922024, -12682618.43513927 4824537.459077292, -12692944.300305879 4788995.598050187, -12701018.097817369 4752875.504328652, -12706807.96408353 4716319.727420906, -12710291.04914735 4679472.5362776555, -12711453.606863352 4642479.349928465, -12710291.04914735 4605486.163579274, -12706807.96408353 4568638.972436024, -12701018.097817369 4532083.195528277, -12692944.300305879 4495963.101806743, -12682618.43513927 4460421.240779637, -12670081.25378992 4425597.879934905, -12655382.234784918 4391630.4511685185, -12638579.388436934 4358653.008403576, -12619739.027904013 4326795.698540711, -12598935.507481838 4296184.247827733, -12576250.92916129 4266939.465675562, -12551774.818609402 4239176.767878684, -12525603.771852452 4213005.721121733, -12497841.074055573 4188529.6105698454, -12468596.291903403 4165845.0322492975, -12437984.841190424 4145041.511827122, -12406127.53132756 4126201.151294202, -12373150.088562617 4109398.3049462177, -12339182.65979623 4094699.2859412157, -12304359.298951497 4082162.104591864, -12268817.437924393 4071836.239425257, -12232697.344202857 4063762.441913767, -12196141.567295112 4057972.5756476047, -12159294.376151862 4054489.490583785, -12122301.18980267 4053326.932867784, -12085308.00345348 4054489.490583785, -12048460.81231023 4057972.5756476047, -12011905.035402484 4063762.441913767, -11975784.94168095 4071836.239425257, -11940243.080653844 4082162.104591864, -11905419.719809111 4094699.285941215, -11871452.291042725 4109398.3049462177, -11838474.848277781 4126201.151294202, -11806617.538414918 4145041.5118271224, -11776006.087701939 4165845.032249297, -11746761.305549769 4188529.6105698454, -11718998.607752891 4213005.721121733, -11692827.56099594 4239176.767878684, -11668351.450444052 4266939.465675562, -11645666.872123504 4296184.247827732, -11624863.351701329 4326795.698540711, -11606022.991168408 4358653.008403575, -11589220.144820424 4391630.451168518, -11574521.125815421 4425597.879934905, -11561983.944466071 4460421.240779637, -11551658.079299463 4495963.101806742, -11543584.281787973 4532083.195528277, -11537794.415521812 4568638.972436024, -11534311.330457991 4605486.163579274, -11533148.77274199 4642479.349928465))))'
            },
            "url": 'https://sample.com/geoserver/wms?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&FORMAT=image%2Fvnd.jpeg-png8&TRANSPARENT=true&LAYERS=workspace%3Agdy_pet_sys&STYLES=&SRS=EPSG%3A4326&CRS=EPSG%3A4326&TILED=false&authkey=9cf6ff4e-2529-40cb-9ff8-f142c550b579&WIDTH=1410&HEIGHT=497&BBOX=17.68798828125%2C-78.2666015625%2C39.52880859375%2C-16.3037109375'
        };
        // every tile is requested with its own POST
        mockAxios.onPost().replyOnce(() => {
            expect(true).toBeTruthy();
            done();
            return [200, {data: {}}, {"content-type": "image/png"}];
        }).onPost().reply(200, {data: {}}, {"content-type": "image/png"});

        const layer = ReactDOM.render(
            <OpenlayersLayer
                type="wms"
                options={options}
                map={map}/>,
            document.getElementById("container")
        );
        expect(layer).toBeTruthy();
    });

    it('tiled wms layer with long url: successful POST loads the tiles', (done) => {
        let posts = 0;
        let finished = false;
        const finish = (err) => {
            if (finished) {
                return;
            }
            finished = true;
            done(err);
        };
        // a real PNG blob, so that the <img> can decode the POST response
        const canvas = document.createElement('canvas');
        canvas.width = 4;
        canvas.height = 4;
        canvas.getContext('2d').fillRect(0, 0, 4, 4);
        canvas.toBlob((pngBlob) => {
            mockAxios.onPost().reply(() => {
                posts++;
                return [200, pngBlob, { "content-type": "image/png" }];
            });
            const layer = ReactDOM.render(<OpenlayersLayer type="wms"
                options={{
                    type: 'wms',
                    visibility: true,
                    maxLengthUrl: 10,
                    // own url: failTiles in WMSLayer is a module registry shared between tests
                    url: 'http://post-tiled-ok/geoserver/wms',
                    name: 'workspace:layer'
                }}
                map={map} />, document.getElementById("container"));
            const source = layer.layer.getSource();
            source.on('tileloaderror', () => finish(new Error('unexpected tileloaderror')));
            source.on('tileloadend', (e) => {
                try {
                    expect(posts > 0).toBe(true);
                    expect(e.tile.getState()).toBe(TileState.LOADED);
                    expect(e.tile.getImage().width > 0).toBe(true);
                } catch (err) {
                    finish(err);
                    return;
                }
                finish();
            });
        }, 'image/png');
    });

    it('test wms vector formats', () => {
        const options = {
            "type": 'wms',
            "visibility": true,
            "name": 'osm:vector_tile',
            "group": 'Vector',
            "url": "http://sample.server/geoserver/wms"
        };

        let layer = ReactDOM.render(<OpenlayersLayer
            type="wms"
            options={{
                ...options,
                format: 'application/json;type=geojson'
            }}
            map={map} />, document.getElementById("container"));

        expect(layer).toBeTruthy();
        expect(map.getLayers().getLength()).toBe(1);
        expect(layer.layer.constructor.name).toBe('VectorTileLayer');
        expect(layer.layer.getSource().format_.constructor.name).toBe('GeoJSON');

        layer = ReactDOM.render(<OpenlayersLayer
            type="wms"
            options={{
                ...options,
                format: 'application/vnd.mapbox-vector-tile'
            }}
            map={map} />, document.getElementById("container"));
        expect(layer).toBeTruthy();
        expect(map.getLayers().getLength()).toBe(1);
        expect(layer.layer.constructor.name).toBe('VectorTileLayer');
        expect(layer.layer.getSource().format_.constructor.name).toBe('MVT');

        layer = ReactDOM.render(<OpenlayersLayer
            type="wms"
            options={{
                ...options,
                format: 'application/json;type=topojson'
            }}
            map={map} />, document.getElementById("container"));

        expect(layer).toBeTruthy();
        expect(map.getLayers().getLength()).toBe(1);
        expect(layer.layer.constructor.name).toBe('VectorTileLayer');
        expect(layer.layer.getSource().format_.constructor.name).toBe('TopoJSON');
    });

    it('test wms vector formats styles are applied', (done) => {
        const options = {
            "type": 'wms',
            "visibility": true,
            "name": 'osm:vector_tile',
            "group": 'Vector',
            "url": "http://sample.server/geoserver/wms",
            "vectorStyle": {
                "color": "#ff0000",
                "fillColor": "#ffff00",
                "fillOpacity": 0.5
            }
        };

        let layer = ReactDOM.render(<OpenlayersLayer
            type="wms"
            options={{
                ...options,
                format: 'application/json;type=geojson'
            }}
            map={map} />, document.getElementById("container"));

        expect(layer).toBeTruthy();
        expect(map.getLayers().getLength()).toBe(1);
        expect(layer.layer.constructor.name).toBe('VectorTileLayer');
        expect(layer.layer.getSource().format_.constructor.name).toBe('GeoJSON');
        setTimeout(() => {
            const style = layer.layer.getStyle();
            expect(style).toBeTruthy();
            expect(style.getStroke().getColor()).toBe('rgb(255, 0, 0)');
            expect(style.getFill().getColor()).toBe('rgba(255, 255, 0, 0.5)');
            done();
        }, 0);
    });

    it('test wms vector formats remote styles are applied', (done) => {
        const SLD = `<?xml version="1.0" encoding="ISO-8859-1"?>
            <StyledLayerDescriptor version="1.0.0"
                xsi:schemaLocation="http://www.opengis.net/sld StyledLayerDescriptor.xsd"
                xmlns="http://www.opengis.net/sld"
                xmlns:ogc="http://www.opengis.net/ogc"
                xmlns:xlink="http://www.w3.org/1999/xlink"
                xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
            <NamedLayer>
                <Name>Simple Polygon</Name>
                <UserStyle>
                <Title>Simple Polygon</Title>
                <FeatureTypeStyle>
                    <Rule>
                    <PolygonSymbolizer>
                        <Stroke>
                            <CssParameter name="stroke">#FF0000</CssParameter>
                            <CssParameter name="stroke-width">2</CssParameter>
                        </Stroke>
                        <Fill>
                            <CssParameter name="fill">#FFFF00</CssParameter>
                            <CssParameter name="fill-opacity">0.5</CssParameter>
                        </Fill>
                    </PolygonSymbolizer>
                    </Rule>
                </FeatureTypeStyle>
                </UserStyle>
            </NamedLayer>
            </StyledLayerDescriptor>`;
        mockAxios.onGet().reply(200, SLD);
        const options = {
            "type": 'wms',
            "visibility": true,
            "name": 'osm:vector_tile',
            "group": 'Vector',
            "url": "http://sample.server/geoserver/wms",
            "vectorStyle": {
                "url": "http://mystyle",
                "format": "sld"
            }
        };
        let layer = ReactDOM.render(<OpenlayersLayer
            type="wms"
            options={{
                ...options,
                format: 'application/json;type=geojson'
            }}
            map={map} />, document.getElementById("container"));

        expect(layer).toBeTruthy();
        expect(map.getLayers().getLength()).toBe(1);
        expect(layer.layer.constructor.name).toBe('VectorTileLayer');
        expect(layer.layer.getSource().format_.constructor.name).toBe('GeoJSON');
        waitFor(() => {
            const style = layer.layer.getStyle()()[0];
            expect(style).toBeTruthy();
            expect(style.getStroke().getColor()).toBe('#FF0000');
            // currently SLD parser use fillOpacity instead of opacity
            // and probably this cause wrong parsing of opacity
            // added a wrapper to the openlayers parser to manage the issue related to opacity
            return expect(style.getFill().getColor()).toBe('rgba(255, 255, 0, 0.5)');
        })
            .then(() => done())
            .catch(done);
    });

    it('wms layer attribution with credits - create and update layer', () => {
        const TEXT1 = "some attribution";
        const TEXT2 = "some other attibution";
        const CREDITS1 = {
            imageUrl: "test.jpg",
            title: "test"
        };

        var options = {
            "type": "wms",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            credits: {
                title: TEXT1
            },
            "format": "image/png",
            "url": "http://sample.server/geoserver/wms"
        };
        // create layers
        var layer = ReactDOM.render(
            <OpenlayersLayer type="wms"
                options={options} map={map} />, document.getElementById("container"));

        expect(layer).toBeTruthy();
        // check creation
        expect(map.getLayers().getLength()).toBe(1);
        expect(map.getLayers().item(0).getSource().urls.length).toBe(1);
        expect(map.getLayers().item(0).getSource().getAttributions()).toBeTruthy();
        expect(map.getLayers().item(0).getSource().getAttributions()()[0]).toBe(TEXT1);
        // check remove
        ReactDOM.render(
            <OpenlayersLayer type="wms"
                options={{...options, credits: undefined}} map={map} />, document.getElementById("container"));
        expect(map.getLayers().item(0).getSource().getAttributions()).toBeFalsy();
        // check update
        ReactDOM.render(
            <OpenlayersLayer type="wms"
                options={{ ...options, credits: {title: TEXT2} }} map={map} />, document.getElementById("container"));
        expect(map.getLayers().item(0).getSource().getAttributions()).toBeTruthy();
        expect(map.getLayers().item(0).getSource().getAttributions()()[0]).toBe(TEXT2);
        // check content update
        ReactDOM.render(
            <OpenlayersLayer type="wms"
                options={options} map={map} />, document.getElementById("container"));
        expect(map.getLayers().item(0).getSource().getAttributions()).toBeTruthy();
        expect(map.getLayers().item(0).getSource().getAttributions()()[0]).toBe(TEXT1);
        // check complex contents
        ReactDOM.render(
            <OpenlayersLayer type="wms"
                options={{...options, credits: CREDITS1}} map={map} />, document.getElementById("container"));
        expect(map.getLayers().item(0).getSource().getAttributions()).toBeTruthy();
        expect(map.getLayers().item(0).getSource().getAttributions()()[0]).toBe('<img src="test.jpg" title="test">');
    });

    it('creates a wms elevation layer for openlayers map', () => {
        var options = {
            "type": "wms",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "application/bil16",
            "useForElevation": true,
            "url": "http://sample.server/geoserver/wms"
        };
        // create layers
        var layer = ReactDOM.render(
            <OpenlayersLayer type="wms"
                options={options} map={map} />, document.getElementById("container"));

        expect(layer).toBeTruthy();
        // count layers
        expect(map.getLayers().getLength()).toBe(1);
        expect(map.getLayers().item(0).get('getElevation')).toBeTruthy();
    });

    it('creates a single tile wms layer for openlayers map', () => {
        var options = {
            "type": "wms",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            "singleTile": true,
            "url": "http://sample.server/geoserver/wms"
        };
        // create layers
        var layer = ReactDOM.render(
            <OpenlayersLayer type="wms"
                options={options} map={map} />, document.getElementById("container"));

        expect(layer).toBeTruthy();
        // count layers
        expect(map.getLayers().getLength()).toBe(1);
        expect(map.getLayers().item(0).getSource().getUrl()).toBeTruthy();
        expect(map.getLayers().item(0).getSource().getAttributions()).toBeFalsy();
    });
    it('single tile wms layer for openlayers map sends tiled=false', (done) => {
        var options = {
            "type": "wms",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            "singleTile": true,
            "url": "http://sample.server/geoserver/wms"
        };
        // create layers
        var layer = ReactDOM.render(
            <OpenlayersLayer type="wms"
                options={options} map={map} />, document.getElementById("container"));

        expect(layer).toBeTruthy();
        const loadFun = (image, src) => {
            const tiled = src.match(/TILED=([^&]+)/i)[1];
            expect(tiled.toLowerCase()).toBe("false");
            done();
        };
        map.getLayers().item(0).getSource().setImageLoadFunction(loadFun);
        map.getLayers().item(0).getSource().refresh();
    });
    it('creates a single tile credits', () => {
        var options = {
            "type": "wms",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            "credits": {
                title: "some attribution"
            },
            "singleTile": true,
            "url": "http://sample.server/geoserver/wms"
        };
        // create layers
        var layer = ReactDOM.render(
            <OpenlayersLayer type="wms"
                options={options} map={map} />, document.getElementById("container"));

        expect(layer).toBeTruthy();
        // count layers
        expect(map.getLayers().getLength()).toBe(1);
        expect(map.getLayers().item(0).getSource().getUrl()).toBeTruthy();
        expect(map.getLayers().item(0).getSource().getAttributions()).toBeTruthy();
    });

    it('creates a single tile wms layer for openlayers map ratio', (done) => {
        var options = {
            "type": "wms",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            "singleTile": true,
            "url": "http://sample.server/geoserver/wms"
        };
        // create layers
        var layer = ReactDOM.render(
            <OpenlayersLayer type="wms"
                options={options} map={map} />, document.getElementById("container"));

        expect(layer).toBeTruthy();
        // count layers
        expect(map.getLayers().getLength()).toBe(1);
        expect(map.getLayers().item(0).getSource().getUrl()).toBeTruthy();
        let width = 0;
        const loadFun = (image, src) => {
            if (width === 0) {
                width = parseInt(src.match(/WIDTH=([0-9]+)/i)[1], 10);
                // the image is requested while the map renders a frame, the layer has to be replaced after it
                setTimeout(() => {
                    layer = ReactDOM.render(
                        <OpenlayersLayer type="wms"
                            options={Object.assign({}, options, {
                                ratio: 2
                            })} map={map} />, document.getElementById("container"));
                    map.getLayers().item(0).getSource().setImageLoadFunction(loadFun);
                    map.getLayers().item(0).getSource().refresh();
                });
            } else {
                const oldWidth = width;
                width = parseInt(src.match(/WIDTH=([0-9]+)/i)[1], 10);
                expect(oldWidth !== width).toBe(true);
                done();
            }
        };
        map.getLayers().item(0).getSource().setImageLoadFunction(loadFun);
        map.getLayers().item(0).getSource().refresh();
    });

    it('test wms custom resolutions', () => {
        var options = {
            "type": "wms",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            "singleTile": false,
            "resolutions": [100, 10, 3, 2, 1],
            "url": "http://sample.server/geoserver/wms"
        };
        // create layers
        var layer = ReactDOM.render(
            <OpenlayersLayer type="wms"
                options={options} map={map} />, document.getElementById("container"));

        expect(layer).toBeTruthy();
        // count layers
        expect(map.getLayers().getLength()).toBe(1);
        expect(map.getLayers().item(0).getSource().tileGrid.getResolutions().length).toBe(5);
    });

    it('creates a wmts layer for openlayers map', () => {
        var options = {
            "type": "wmts",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            "tileMatrixSet": [
                {
                    "TileMatrix": [],
                    "ows:Identifier": "EPSG:900913",
                    "ows:SupportedCRS": "urn:ogc:def:crs:EPSG::900913"
                }
            ],
            "url": "http://sample.server/geoserver/gwc/service/wmts"
        };
        // create layers
        var layer = ReactDOM.render(
            <OpenlayersLayer type="wmts"
                options={options} map={map}/>, document.getElementById("container"));


        expect(layer).toBeTruthy();
        // count layers
        expect(map.getLayers().getLength()).toBe(1);
        expect(map.getLayers().item(0).getSource().urls.length).toBe(1);
        expect(map.getLayers().item(0).getSource().getStyle()).toBe("");
    });
    it('creates a wmts layer with style for openlayers map', () => {
        var options = {
            "type": "wmts",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            "tileMatrixSet": [
                {
                    "TileMatrix": [],
                    "ows:Identifier": "EPSG:900913",
                    "ows:SupportedCRS": "urn:ogc:def:crs:EPSG::900913"
                }
            ],
            "style": "teststyle",
            "url": "http://sample.server/geoserver/gwc/service/wmts"
        };
        // create layers
        var layer = ReactDOM.render(
            <OpenlayersLayer type="wmts"
                options={options} map={map} />, document.getElementById("container"));


        expect(layer).toBeTruthy();
        // count layers
        expect(map.getLayers().getLength()).toBe(1);
        expect(map.getLayers().item(0).getSource().urls.length).toBe(1);
        expect(map.getLayers().item(0).getSource().getStyle()).toBe("teststyle");
    });
    it('test wmts resolutions, maxResolutions and minResolutions', () => {
        var options = {
            "type": "wmts",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            ...sampleTileMatrixConfig900913,
            "url": "http://sample.server/geoserver/gwc/service/wmts"
        };
        // create layers
        const layer = ReactDOM.render(
            <OpenlayersLayer type="wmts"
                options={options} map={map}/>, document.getElementById("container"));


        expect(layer).toBeTruthy();
        // count layers
        expect(map.getLayers().getLength()).toBe(1);

        const wmtsLayer = map.getLayers().item(0);
        const expectedResolutions = sampleTileMatrixConfig900913.tileMatrixSet[0].TileMatrix.map( e => e.ScaleDenominator * 0.28E-3);
        wmtsLayer.getSource().getTileGrid().getResolutions().map((v, i) => expect(v).toBe(expectedResolutions[i]));
    });
    it('test wmts sizes and tile sizes', () => {
        var options = {
            "type": "wmts",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            ...sampleTileMatrixConfig900913,
            "url": "http://sample.server/geoserver/gwc/service/wmts"
        };
        // create layers
        const layer = ReactDOM.render(
            <OpenlayersLayer type="wmts"
                options={options} map={map} />, document.getElementById("container"));


        expect(layer).toBeTruthy();
        // count layers
        expect(map.getLayers().getLength()).toBe(1);

        const wmtsLayer = map.getLayers().item(0);
        expect(wmtsLayer.getSource().getTileGrid().getTileSize(1)[0]).toBe(256);
        expect(wmtsLayer.getSource().getTileGrid().getTileSize(1)[1]).toBe(512);
        expect(wmtsLayer.getSource().getTileGrid().getFullTileRange(1).minX).toBe(0);
        expect(wmtsLayer.getSource().getTileGrid().getFullTileRange(1).maxX).toBe(1);
        expect(wmtsLayer.getSource().getTileGrid().getFullTileRange(1).minY).toBe(0);
        expect(wmtsLayer.getSource().getTileGrid().getFullTileRange(1).maxY).toBe(1);
        expect(wmtsLayer.getSource().getTileGrid().getFullTileRange(2).minX).toBe(0);
        expect(wmtsLayer.getSource().getTileGrid().getFullTileRange(2).maxX).toBe(3);
        expect(wmtsLayer.getSource().getTileGrid().getFullTileRange(2).minY).toBe(0);
        expect(wmtsLayer.getSource().getTileGrid().getFullTileRange(2).maxY).toBe(3);
    });
    it('test wmts layer extent', () => {
        var options = {
            "type": "wmts",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            "bbox": {
                crs: "EPSG:4326",
                bounds: {
                    minx: 10,
                    maxx: 15,
                    miny: 40,
                    maxy: 45
                }
            },
            ...sampleTileMatrixConfig900913,
            "url": "http://sample.server/geoserver/gwc/service/wmts"
        };
        // create layers
        const layer = ReactDOM.render(
            <OpenlayersLayer type="wmts"
                options={options} map={map} />, document.getElementById("container"));


        expect(layer).toBeTruthy();
        // count layers
        expect(map.getLayers().getLength()).toBe(1);

        const wmtsLayer = map.getLayers().item(0);
        expect(Math.floor(wmtsLayer.getSource().getTileGrid().getExtent()[0])).toBe(1113194);
        expect(Math.floor(wmtsLayer.getSource().getTileGrid().getExtent()[1])).toBe(4865942);
        expect(Math.floor(wmtsLayer.getSource().getTileGrid().getExtent()[2])).toBe(1669792);
        expect(Math.floor(wmtsLayer.getSource().getTileGrid().getExtent()[3])).toBe(5621521);
    });
    it('test wmts layer extent out of bounds', () => {
        var options = {
            "type": "wmts",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            "bbox": {
                crs: "EPSG:4326",
                bounds: {
                    minx: -360,
                    maxx: 360,
                    miny: -90,
                    maxy: 90
                }
            },
            ...sampleTileMatrixConfig900913,
            "url": "http://sample.server/geoserver/gwc/service/wmts"
        };
        // create layers
        const layer = ReactDOM.render(
            <OpenlayersLayer type="wmts"
                options={options} map={map} />, document.getElementById("container"));


        expect(layer).toBeTruthy();
        // count layers
        expect(map.getLayers().getLength()).toBe(1);

        const wmtsLayer = map.getLayers().item(0);
        expect(Math.floor(wmtsLayer.getSource().getTileGrid().getExtent()[0])).toBe(-20037509);
        expect(Math.floor(wmtsLayer.getSource().getTileGrid().getExtent()[1])).toBe(-20037509);
        expect(Math.floor(wmtsLayer.getSource().getTileGrid().getExtent()[2])).toBe(20037508);
        expect(Math.floor(wmtsLayer.getSource().getTileGrid().getExtent()[3])).toBe(20037508);
    });
    [{
        code: 'EPSG:2154',
        def: '+proj=lcc +lat_1=49 +lat_2=44 +lat_0=46.5 +lon_0=3 +x_0=700000 +y_0=6600000 +ellps=GRS80 +units=m +no_defs',
        extent: [-378305.81, 6093283.21, 1212610.74, 7186901.68]
    }, {
        code: 'EPSG:3948',
        def: '+proj=lcc +lat_1=47.25 +lat_2=48.75 +lat_0=48 +lon_0=3 +x_0=1700000 +y_0=7200000 +ellps=GRS80 +units=m +no_defs',
        extent: [618180.54, 6527546.03, 2211981.05, 7620707.95]
    }].forEach(({ code, def, extent }) => {
        describe(`wmts extent in ${code}`, () => {
            let projection;
            let previousExtent;
            const resolution = Math.max(extent[2] - extent[0], extent[3] - extent[1]) / (256 * 64);
            const createSource = (bbox) => Layers.createLayer('wmts', {
                srs: code,
                name: 'ortho2021',
                url: 'https://example.com/wmts',
                requestEncoding: 'KVP',
                bbox,
                matrixIds: { [code]: [{ identifier: '0' }] },
                tileMatrixSet: [{
                    'ows:Identifier': code,
                    'ows:SupportedCRS': `urn:ogc:def:crs:EPSG::${code.split(':')[1]}`,
                    TileMatrix: [{
                        'ows:Identifier': '0',
                        ScaleDenominator: resolution / 0.00028,
                        TopLeftCorner: `${extent[0]} ${extent[3]}`,
                        TileWidth: 256,
                        TileHeight: 256,
                        MatrixWidth: 64,
                        MatrixHeight: 64
                    }]
                }]
            }).getSource();
            const getTileUrl = (source, coordinate = transform([-1.68, 48.11], 'EPSG:4326', code)) => {
                const tileCoord = source.getTileCoordForTileUrlFunction(
                    source.getTileGrid().getTileCoordForCoordAndResolution(coordinate, resolution), projection
                );
                return source.getTileUrlFunction()(tileCoord, 1, projection);
            };
            beforeEach(() => {
                proj4.defs(code, def);
                register(proj4);
                projection = get(code);
                previousExtent = projection.getExtent();
                projection.setExtent(extent);
            });
            afterEach(() => {
                projection.setExtent(previousExtent);
            });
            [Number, String].forEach(convert => {
                it(`requests tiles with a worldwide WGS84 bbox containing ${convert.name} coordinates`, () => {
                    const source = createSource({
                        crs: 'EPSG:4326',
                        bounds: {
                            minx: convert(-180), miny: convert(-90), maxx: convert(180), maxy: convert(90)
                        }
                    });
                    expect(getTileUrl(source)).toContain('TileMatrix=0');
                    expect(source.getTileCoordForTileUrlFunction([0, 64, 0], projection)).toBe(null);
                    expect(source.getTileCoordForTileUrlFunction([0, 0, 64], projection)).toBe(null);
                });
            });
            it('preserves matrix bounds without adding an extent when no bbox is provided', () => {
                const source = createSource();
                expect(source.getTileGrid().getExtent()).toBe(null);
                expect(getTileUrl(source)).toContain('TileMatrix=0');
                expect(source.getTileCoordForTileUrlFunction([0, 64, 0], projection)).toBe(null);
            });
            it('keeps clipping tiles to a valid layer bbox', () => {
                const [x, y] = transform([-1.68, 48.11], 'EPSG:4326', code);
                const source = createSource({
                    crs: code,
                    bounds: { minx: x - 10000, miny: y - 10000, maxx: x + 10000, maxy: y + 10000 }
                });
                expect(getTileUrl(source)).toContain('TileMatrix=0');
                expect(getTileUrl(source, [x + 100000, y])).toBe(undefined);
            });
            it('clips a partially overlapping bbox to the projection extent', () => {
                const source = createSource({
                    crs: code,
                    bounds: { minx: extent[0] - 100000, miny: extent[1], maxx: extent[2], maxy: extent[3] }
                });
                expect(source.getTileGrid().getExtent()).toEqual(extent);
                expect(getTileUrl(source)).toContain('TileMatrix=0');
            });
            it('does not request tiles for a genuine bbox outside the projection area', () => {
                const source = createSource({
                    crs: 'EPSG:4326',
                    bounds: { minx: -74, miny: 40, maxx: -73, maxy: 41 }
                });
                expect(getTileUrl(source)).toBe(undefined);
            });
        });
    });
    it('keeps requesting Mercator tiles with a worldwide WGS84 bbox', () => {
        const projection = get('EPSG:3857');
        const source = Layers.createLayer('wmts', {
            srs: 'EPSG:3857',
            name: 'ortho2021',
            url: 'https://example.com/wmts',
            requestEncoding: 'KVP',
            ...sampleTileMatrixConfig900913,
            bbox: {
                crs: 'EPSG:4326',
                bounds: { minx: -180, miny: -90, maxx: 180, maxy: 90 }
            }
        }).getSource();
        expect(source.getTileGrid().getExtent()).toEqual(projection.getExtent());
        const tileCoord = source.getTileCoordForTileUrlFunction([0, 0, 0], projection);
        expect(source.getTileUrlFunction()(tileCoord, 1, projection)).toContain('TileMatrix=EPSG%3A900913%3A0');
    });
    it('test fix for OL draw image (remove when OL > 5.3.0) ', () => {
        // see https://github.com/openlayers/openlayers/issues/8700
        var options = {
            "type": "wmts",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            "url": "http://sample.server/geoserver/gwc/service/wmts",
            ...lowResGridset
        };
        // create layers
        const layer = ReactDOM.render(
            <OpenlayersLayer type="wmts"
                options={options} map={map} />, document.getElementById("container"));


        expect(layer).toBeTruthy();
        // count layers
        expect(map.getLayers().getLength()).toBe(1);

        const wmtsLayer = map.getLayers().item(0);
        const expectedResolutions = lowResGridset.tileMatrixSet[0].TileMatrix.map(e => e.ScaleDenominator * 0.28E-3);
        wmtsLayer.getSource().getTileGrid().getResolutions().map((v, i) => expect(v).toBe(expectedResolutions[i]));
        expect(wmtsLayer.getMaxResolution()).toBeMoreThan(wmtsLayer.getSource().getTileGrid().getResolutions()[0]);
    });

    it('creates a wmts layer with multiple urls for openlayers map', () => {
        var options = {
            "type": "wmts",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            "tileMatrixSet": [
                {
                    "TileMatrix": [],
                    "ows:Identifier": "EPSG:900913",
                    "ows:SupportedCRS": "urn:ogc:def:crs:EPSG::900913"
                }
            ],
            "url": ["http://sample.server/geoserver/gwc/service/wmts", "http://sample.server/geoserver/gwc/service/wmts"]
        };
        // create layers
        var layer = ReactDOM.render(
            <OpenlayersLayer type="wmts"
                options={options} map={map}/>, document.getElementById("container"));


        expect(layer).toBeTruthy();
        // count layers
        expect(map.getLayers().getLength()).toBe(1);
        expect(map.getLayers().item(0).getSource().urls.length).toBe(2);
    });

    it('creates a wms layer for openlayers map with custom tileSize', () => {
        var options = {
            "type": "wms",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            "tileSize": 512,
            "url": "http://sample.server/geoserver/wms"
        };
        // create layers
        var layer = ReactDOM.render(
            <OpenlayersLayer type="wms"
                options={options} map={map}/>, document.getElementById("container"));

        expect(layer).toBeTruthy();
        // count layers
        expect(map.getLayers().getLength()).toBe(1);
        expect(map.getLayers().item(0).getProperties().source.getTileGrid().getTileSize()).toBe(512);
    });

    it('creates a wms layer with multiple urls for openlayers map', () => {
        var options = {
            "type": "wms",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            "url": ["http://sample.server/geoserver/wms", "http://sample.server/geoserver/wms"]
        };
        // create layers
        var layer = ReactDOM.render(
            <OpenlayersLayer type="wms"
                options={options} map={map}/>, document.getElementById("container"));

        expect(layer).toBeTruthy();
        // count layers
        expect(map.getLayers().getLength()).toBe(1);
        expect(map.getLayers().item(0).getSource().urls.length).toBe(2);
    });

    it('allows wmts url-parameters to be added to url', () => {
        var options = {
            "type": "wmts",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            "params": {
                "myparam1": "myvalue1",
                "myparam2": "myvalue2"
            },
            "tileMatrixSet": [
                {
                    "TileMatrix": [],
                    "ows:Identifier": "EPSG:900913",
                    "ows:SupportedCRS": "urn:ogc:def:crs:EPSG::900913"
                }
            ],
            "url": ["http://sample.server/geoserver/gwc/service/wmts"]
        };
        // create layer
        var layer = ReactDOM.render(
            <OpenlayersLayer type="wmts"
                options={options} map={map}/>, document.getElementById("container"));


        expect(layer).toBeTruthy();
        // count layers
        expect(map.getLayers().getLength()).toBe(1);
        const url = map.getLayers().item(0).getSource().urls[0];
        expect(url.includes('myparam1=myvalue1')).toBe(true);
        expect(url.includes('myparam2=myvalue2')).toBe(true);
    });

    it('test correct wms origin', () => {
        var options = {
            "type": "wms",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            "url": ["http://sample.server/geoserver/wms"]
        };
        // create layers
        var layer = ReactDOM.render(
            <OpenlayersLayer type="wms"
                options={options} map={map} />, document.getElementById("container"));


        expect(layer).toBeTruthy();
        // count layers
        expect(map.getLayers().getLength()).toBe(1);
        expect(map.getLayers().item(0).getSource().getTileGrid().getOrigin()).toEqual([-20037508.342789244, -20037508.342789244]);
    });
    it('creates a wms layer with custom origin', () => {
        var options = {
            "type": "wms",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            "origin": [0, 0],
            "url": ["http://sample.server/geoserver/wms"]
        };
        // create layers
        var layer = ReactDOM.render(
            <OpenlayersLayer type="wms"
                options={options} map={map}/>, document.getElementById("container"));


        expect(layer).toBeTruthy();
        // count layers
        expect(map.getLayers().getLength()).toBe(1);
        expect(map.getLayers().item(0).getSource().getTileGrid().getOrigin()).toEqual([0, 0]);
    });

    it('creates a wms layer with proxy  for openlayers map', () => {
        var options = {
            "type": "wms",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            "forceProxy": true,
            "url": ["http://sample.server/geoserver/wms", "http://sample.server/geoserver/wms"]
        };
        // create layers
        var layer = ReactDOM.render(
            <OpenlayersLayer type="wms"
                options={options} map={map}/>, document.getElementById("container"));


        expect(layer).toBeTruthy();
        // count layers
        expect(map.getLayers().getLength()).toBe(1);
        expect(map.getLayers().item(0).getSource().urls.length).toBe(2);
    });

    it('creates a graticule layer for openlayers map', () => {
        var options = {
            "visibility": true
        };
        // create layers
        var layer = ReactDOM.render(
            <OpenlayersLayer type="graticule"
                options={options} map={map}/>, document.getElementById("container"));


        expect(layer).toBeTruthy();
        expect(layer.layer).toBeTruthy();
    });

    describe('Google layer', () => {
        it('layer creator returns null without failing if window.google doesn\'t exist', () => {
            var options = {
                "type": "google",
                "name": "ROADMAP",
                "visibility": true
            };
            window.google = undefined;
            let layer = ReactDOM.render(
                <OpenlayersLayer type="google" options={options} map={map} mapId="map"/>, document.getElementById("container"));
            expect(layer).toBeTruthy(); // no exception on creation
        });
        it('creates a google layer for openlayers map', () => {
            var google = {
                maps: {
                    MapTypeId: {
                        HYBRID: 'hybrid',
                        SATELLITE: 'satellite',
                        ROADMAP: 'roadmap',
                        TERRAIN: 'terrain'
                    },
                    Map: function() {
                        this.setMapTypeId = function() {};
                        this.setCenter = function() {};
                        this.setZoom = function() {};
                        this.setTilt = function() {};
                    },
                    LatLng: function() {

                    }
                }
            };
            var options = {
                "type": "google",
                "name": "ROADMAP",
                "visibility": true
            };
            window.google = google;

            // create layers
            let layer = ReactDOM.render(
                <OpenlayersLayer type="google" options={options} map={map} mapId="map"/>, document.getElementById("container"));

            expect(layer).toBeTruthy();
            // count layers
            // google maps does not create a real ol layer, it is just injecting a gmaps api layer into DOM
            expect(map.getLayers().getLength()).toBe(0);
        });
    });


    it('creates and overlay layer for openlayers map', () => {
        let container = document.createElement('div');
        container.id = 'ovcontainer';
        document.body.appendChild(container);

        let element = document.createElement('div');
        element.id = 'overlay-1';
        document.body.appendChild(element);

        let options = {
            id: 'overlay-1',
            position: [13, 43]
        };
        // create layers
        let layer = ReactDOM.render(
            <OpenlayersLayer type="overlay"
                options={options} map={map}/>, document.getElementById('ovcontainer'));

        expect(layer).toBeTruthy();

        expect(document.getElementById('overlay-1-overlay')).toBeTruthy();
    });

    it('creates and overlay layer for openlayers map with close support', () => {
        let container = document.createElement('div');
        container.id = 'ovcontainer';
        document.body.appendChild(container);

        let element = document.createElement('div');
        element.id = 'overlay-1';
        let closeElement = document.createElement('div');
        closeElement.className = 'close';
        element.appendChild(closeElement);
        document.body.appendChild(element);
        let closed = false;
        let options = {
            id: 'overlay-1',
            position: [13, 43],
            onClose: () => {
                closed = true;
            }
        };
        // create layers
        let layer = ReactDOM.render(
            <OpenlayersLayer type="overlay"
                options={options} map={map}/>, document.getElementById('ovcontainer'));

        expect(layer).toBeTruthy();
        const overlayElement = document.getElementById('overlay-1-overlay');
        expect(overlayElement).toBeTruthy();
        const close = overlayElement.getElementsByClassName('close')[0];
        close.click();
        expect(closed).toBe(true);
    });

    it('creates and overlay layer for openlayers map with onLink support', () => {
        let container = document.createElement('div');
        container.id = 'ovcontainer';
        document.body.appendChild(container);

        let element = document.createElement('div');
        element.id = 'overlay-1';
        let linkElement = document.createElement('a');
        linkElement.className = 'link';
        element.appendChild(linkElement);
        document.body.appendChild(element);
        let clicked = false;
        let options = {
            id: 'overlay-1',
            position: [13, 43],
            onLink: () => {
                clicked = true;
            }
        };
        // create layers
        let layer = ReactDOM.render(
            <OpenlayersLayer type="overlay"
                options={options} map={map} />, document.getElementById('ovcontainer'));

        expect(layer).toBeTruthy();
        const overlayElement = document.getElementById('overlay-1-overlay');
        expect(overlayElement).toBeTruthy();
        const link = overlayElement.getElementsByClassName('link')[0];
        link.click();
        expect(clicked).toBe(true);
    });

    it('creates and overlay layer for openlayers map with no data-reactid attributes', () => {
        let container = document.createElement('div');
        container.id = 'ovcontainer';
        document.body.appendChild(container);

        let element = document.createElement('div');
        element.id = 'overlay-1';
        let closeElement = document.createElement('div');
        closeElement.className = 'close';
        element.appendChild(closeElement);
        document.body.appendChild(element);
        let options = {
            id: 'overlay-1',
            position: [13, 43]
        };
        // create layers
        let layer = ReactDOM.render(
            <OpenlayersLayer type="overlay"
                options={options} map={map}/>, document.getElementById('ovcontainer'));

        expect(layer).toBeTruthy();
        const overlayElement = document.getElementById('overlay-1-overlay');
        expect(overlayElement.getAttribute('data-reactid')).toBeFalsy();
        const close = overlayElement.getElementsByClassName('close')[0];
        expect(close.getAttribute('data-reactid')).toBeFalsy();
    });

    it('creates a vector layer for openlayers map', () => {
        var options = {
            crs: 'EPSG:4326',
            features: {
                'type': 'FeatureCollection',
                'crs': {
                    'type': 'name',
                    'properties': {
                        'name': 'EPSG:4326'
                    }
                },
                'features': [
                    {
                        'type': 'Feature',
                        'geometry': {
                            'type': 'Polygon',
                            'coordinates': [[
                                [13, 43],
                                [15, 43],
                                [15, 44],
                                [13, 44]
                            ]]
                        }
                    }
                ]
            }
        };
        // create layers
        var layer = ReactDOM.render(
            <OpenlayersLayer type="vector"
                options={options} map={map}/>, document.getElementById("container"));

        expect(layer).toBeTruthy();
        // count layers
        expect(map.getLayers().getLength()).toBe(1);
    });

    it('creates a vector layer with opacity for openlayers map', () => {
        const opacity = 0.45;
        var options = {
            crs: 'EPSG:4326',
            opacity,
            features: {
                'type': 'FeatureCollection',
                'crs': {
                    'type': 'name',
                    'properties': {
                        'name': 'EPSG:4326'
                    }
                },
                'features': [
                    {
                        'type': 'Feature',
                        'geometry': {
                            'type': 'Polygon',
                            'coordinates': [[
                                [13, 43],
                                [15, 43],
                                [15, 44],
                                [13, 44]
                            ]]
                        }
                    }
                ]
            }
        };
        // create layers
        var layer = ReactDOM.render(
            <OpenlayersLayer type="vector"
                options={options} map={map}/>, document.getElementById("container"));

        expect(layer.layer.getOpacity()).toEqual(opacity);
    });

    it('creates a vector layer specifying the feature CRS for openlayers map', () => {
        var options = {
            crs: 'EPSG:4326',
            features: {
                'type': 'FeatureCollection',
                'crs': {
                    'type': 'name',
                    'properties': {
                        'name': 'EPSG:4326'
                    }
                },
                'featureCrs': 'EPSG:3857',
                'features': [
                    {
                        'type': 'Feature',
                        'geometry': {
                            'type': 'Polygon',
                            'coordinates': [[
                                [1447153.3803125600, 5311971.8469454700],
                                [1669792.3618991000, 5311971.8469454700],
                                [1669792.3618991000, 5465442.1833227500],
                                [1447153.3803125600, 5465442.1833227500]
                            ]]
                        }
                    }
                ]
            }
        };
        // create layers
        var layer = ReactDOM.render(
            <OpenlayersLayer type="vector"
                options={options} map={map}/>, document.getElementById("container"));

        expect(layer).toBeTruthy();
        // count layers
        expect(map.getLayers().getLength()).toBe(1);
    });

    it('creates a vector layer with a given marker style', () => {
        var options = {
            styleName: "marker",
            style: {
                iconUrl: "test",
                shadowUrl: "test"
            },
            crs: 'EPSG:4326',
            features: {
                'type': 'FeatureCollection',
                'crs': {
                    'type': 'name',
                    'properties': {
                        'name': 'EPSG:4326'
                    }
                },
                'features': [
                    {
                        'type': 'Feature',
                        'geometry': {
                            'type': 'Point',
                            'coordinates': [13, 44]
                        }
                    },
                    {
                        'type': 'Feature',
                        'geometry': {
                            'type': 'Polygon',
                            'coordinates': [[
                                [13, 43],
                                [15, 43],
                                [15, 44],
                                [13, 44]
                            ]]
                        }
                    }
                ]
            }
        };
        // create layers
        var layer = ReactDOM.render(
            <OpenlayersLayer type="vector"
                options={options} map={map}/>, document.getElementById("container"));

        expect(layer).toBeTruthy();
        // count layers
        expect(map.getLayers().getLength()).toBe(1);
    });

    it('creates a vector layer with a given point style', () => {
        var options = {
            style: {
                type: "Point",
                stroke: {
                    color: "blue",
                    width: 1
                },
                fill: {
                    color: "blue"
                },
                radius: 4
            },
            crs: 'EPSG:4326',
            features: {
                'type': 'FeatureCollection',
                'crs': {
                    'type': 'name',
                    'properties': {
                        'name': 'EPSG:4326'
                    }
                },
                'features': [
                    {
                        'type': 'Feature',
                        'geometry': {
                            'type': 'Point',
                            'coordinates': [13, 44]
                        }
                    }
                ]
            }
        };
        // create layers
        var layer = ReactDOM.render(
            <OpenlayersLayer type="vector"
                options={options} map={map}/>, document.getElementById("container"));

        expect(layer).toBeTruthy();
        // count layers
        expect(map.getLayers().getLength()).toBe(1);
    });

    it('vector layer with a given polygon style', () => {
        var options = {
            styleName: "Polygon",
            crs: 'EPSG:4326',
            features: {
                'type': 'FeatureCollection',
                'crs': {
                    'type': 'name',
                    'properties': {
                        'name': 'EPSG:4326'
                    }
                },
                'features': [
                    {
                        'type': 'Feature',
                        'geometry': {
                            'type': 'Polygon',
                            'coordinates': [[
                                [13, 43],
                                [15, 43],
                                [15, 44],
                                [13, 44]
                            ]]
                        }
                    }
                ]
            }
        };
        // create layers
        var layer = ReactDOM.render(
            <OpenlayersLayer type="vector"
                options={options} map={map}/>, document.getElementById("container"));

        expect(layer).toBeTruthy();
        // count layers
        expect(map.getLayers().getLength()).toBe(1);
    });
    it('creates a vector layer for openlayers map with interactive legend filter', () => {
        const options = {
            type: 'vector',
            features: [
                { type: 'Feature', properties: { "prop1": 0 }, geometry: { type: 'Point', coordinates: [0, 0] } },
                { type: 'Feature', properties: { "prop1": 2 }, geometry: { type: 'Point', coordinates: [1, 0] } },
                { type: 'Feature', properties: { "prop1": 5 }, geometry: { type: 'Point', coordinates: [2, 0] } }
            ],
            title: 'Title',
            visibility: true,
            bbox: {
                crs: 'EPSG:4326',
                bounds: {
                    minx: -180,
                    miny: -90,
                    maxx: 180,
                    maxy: 90
                }
            },
            enableInteractiveLegend: true,
            layerFilter: {
                filters: [{
                    "id": "interactiveLegend",
                    "format": "logic",
                    "version": "1.0.0",
                    "logic": "OR",
                    "filters": [
                        {
                            "format": "geostyler",
                            "version": "1.0.0",
                            "body": [
                                "&&",
                                [
                                    ">",
                                    "prop1",
                                    "0"
                                ], [
                                    "<",
                                    "prop1",
                                    "3"
                                ]
                            ],
                            "id": "&&,>,prop1,0,<,prop1,3"
                        }
                    ]
                }]
            }
        };
        // create layers
        var layer = ReactDOM.render(
            <OpenlayersLayer type="vector"
                options={options} map={map}/>, document.getElementById("container"));

        expect(layer).toBeTruthy();
        // count layers
        const renderedFeatsNum = map.getLayers().getLength();
        const filteredFeatsNum = 1;
        expect(renderedFeatsNum).toEqual(filteredFeatsNum);
    });
    it('change layer visibility for Google Layer', () => {
        var google = {
            maps: {
                MapTypeId: {
                    HYBRID: 'hybrid',
                    SATELLITE: 'satellite',
                    ROADMAP: 'roadmap',
                    TERRAIN: 'terrain'
                },
                Map: function() {
                    this.setMapTypeId = function() {};
                    this.setCenter = function() {};
                    this.setZoom = function() {};
                    this.setTilt = function() {};
                },
                LatLng: function() {

                }
            }
        };
        var options = {
            "type": "google",
            "name": "ROADMAP",
            "visibility": true
        };
        window.google = google;

        // create layers
        let layer = ReactDOM.render(
            <OpenlayersLayer type="google" options={options} map={map} mapId="map"/>, document.getElementById("container"));

        expect(layer).toBeTruthy();
        // count layers
        // google maps does not create a real ol layer, it is just injecting a gmaps api layer into DOM
        expect(map.getLayers().getLength()).toBe(0);
        let div = document.getElementById("mapgmaps");
        expect(div).toBeTruthy();

        // if only one layer for google exists, the div will be hidden
        let newOpts = Object.assign({}, options, {visibility: false});
        layer = ReactDOM.render(
            <OpenlayersLayer type="google" options={newOpts} map={map} mapId="map"/>, document.getElementById("container"));
        expect(div.style.visibility).toBe('hidden');
    });

    it('rotates google layer when ol map is', () => {
        var google = {
            maps: {
                MapTypeId: {
                    HYBRID: 'hybrid',
                    SATELLITE: 'satellite',
                    ROADMAP: 'roadmap',
                    TERRAIN: 'terrain'
                },
                Map: function() {
                    this.setMapTypeId = function() {};
                    this.setCenter = function() {};
                    this.setZoom = function() {};
                    this.setTilt = function() {};
                },
                LatLng: function() {

                },
                event: {
                    trigger() {}
                }
            }
        };
        var options = {
            "type": "google",
            "name": "ROADMAP",
            "visibility": true
        };
        window.google = google;

        // create layers
        let layer = ReactDOM.render(
            <OpenlayersLayer type="google" options={options} map={map} mapId="map"/>, document.getElementById("container"));

        expect(layer).toBeTruthy();
        map.getView().setRotation(Math.PI / 2.0);

        let viewport = map.getViewport();
        viewport.dispatchEvent(new MouseEvent('mousedown'));
        viewport.dispatchEvent(new MouseEvent('mousemove'));
        viewport.dispatchEvent(new MouseEvent('mouseup'));

        let dom = document.getElementById("mapgmaps");
        expect(dom).toBeTruthy();
        expect(dom.style.transform).toBe('rotate(90deg)');
    });

    it('creates a mapquest layer for openlayers map', () => {
        var options = {
            "type": "mapquest",
            "title": "MapQuest",
            "name": "osm",
            "group": "background"
        };
        // create layers
        var layer = ReactDOM.render(
            <OpenlayersLayer type="mapquest" options={options} map={map}/>, document.getElementById("container"));

        expect(layer).toBeTruthy();
        // count layers
        // MapQuest is not supported on Openlayers
        expect(map.getLayers().getLength()).toBe(0);
    });

    it('changes wms layer opacity', () => {
        var options = {
            "type": "wms",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            "opacity": 1.0,
            "url": "http://sample.server/geoserver/wms"
        };
        // create layers
        var layer = ReactDOM.render(
            <OpenlayersLayer type="wms"
                options={options} map={map}/>, document.getElementById("container"));

        expect(layer).toBeTruthy();
        // count layers
        expect(map.getLayers().getLength()).toBe(1);

        expect(layer.layer.getOpacity()).toBe(1.0);

        layer = ReactDOM.render(
            <OpenlayersLayer type="wms"
                options={Object.assign({}, options, {opacity: 0.5})} map={map}/>, document.getElementById("container"));

        expect(layer.layer.getOpacity()).toBe(0.5);
    });

    it('recreates a wms layer when its URL changes', () => {
        const options = {
            type: 'wms',
            visibility: true,
            name: 'nurc:Arc_Sample',
            format: 'image/png',
            url: 'http://sample.server/geoserver/old-wms'
        };
        let component = ReactDOM.render(
            <OpenlayersLayer type="wms" options={options} map={map}/>, document.getElementById("container"));
        const oldLayer = component.layer;
        component = ReactDOM.render(
            <OpenlayersLayer type="wms" options={{...options, url: 'http://sample.server/geoserver/new-wms'}} map={map}/>, document.getElementById("container"));
        expect(component.layer).toNotBe(oldLayer);
        expect(component.layer.getSource().getUrls()[0]).toBe('http://sample.server/geoserver/new-wms');
    });

    it('respects layer ordering', () => {
        var options = {
            "type": "wms",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            "opacity": 1.0,
            "url": "http://sample.server/geoserver/wms"
        };
        // create layers
        var layer = ReactDOM.render(
            <OpenlayersLayer type="wms" position={10}
                options={options} map={map}/>, document.getElementById("container"));

        expect(layer).toBeTruthy();
        // count layers
        expect(map.getLayers().getLength()).toBe(1);

        expect(layer.layer.getZIndex()).toBe(10);

        layer = ReactDOM.render(
            <OpenlayersLayer type="wms" position={2}
                options={options} map={map}/>, document.getElementById("container"));
        expect(layer.layer.getZIndex()).toBe(2);
    });

    it('changes wms params', () => {
        var options = {
            "type": "wms",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            "opacity": 1.0,
            "url": "http://sample.server/geoserver/wms",
            "params": {
                "cql_filter": "INCLUDE"
            }
        };
        // create layers
        var layer = ReactDOM.render(
            <OpenlayersLayer type="wms" observables={["cql_filter"]}
                options={options} map={map}/>, document.getElementById("container"));

        expect(layer).toBeTruthy();
        // count layers
        expect(map.getLayers().getLength()).toBe(1);

        expect(layer.layer.getSource()).toBeTruthy();
        expect(layer.layer.getSource().getParams()).toBeTruthy();
        expect(layer.layer.getSource().getParams().cql_filter).toBe("INCLUDE");

        layer = ReactDOM.render(
            <OpenlayersLayer type="wms" observables={["cql_filter"]}
                options={Object.assign({}, options, {params: {cql_filter: "EXCLUDE"}})} map={map}/>, document.getElementById("container"));
        expect(layer.layer.getSource().getParams().cql_filter).toBe("EXCLUDE");
    });
    it('changes wms params causes cache drop', () => {
        var options = {
            "type": "wms",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            "opacity": 1.0,
            "url": "http://sample.server/geoserver/wms",
            "params": {
                "cql_filter": "INCLUDE"
            }
        };
        // create layers
        var layer = ReactDOM.render(
            <OpenlayersLayer type="wms" observables={["cql_filter"]}
                options={options} map={map} />, document.getElementById("container"));

        expect(layer).toBeTruthy();
        const source = layer.layer.getSource();
        const oldKey = source.getKey();
        // count layers
        expect(map.getLayers().getLength()).toBe(1);

        expect(source).toBeTruthy();
        expect(source.getParams()).toBeTruthy();
        expect(source.getParams().cql_filter).toBe("INCLUDE");

        layer = ReactDOM.render(
            <OpenlayersLayer type="wms" observables={["cql_filter"]}
                options={Object.assign({}, options, { params: { cql_filter: "EXCLUDE" } })} map={map} />, document.getElementById("container"));
        expect(source.getParams().cql_filter).toBe("EXCLUDE");
        expect(source.getKey()).toNotBe(oldKey);
    });
    it('wms layer is recreated when cropToProjectionExtent changes', () => {
        const options = {
            "type": "wms",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            "url": "http://sample.server/geoserver/wms",
            "cropToProjectionExtent": true
        };
        // create initial layer
        let layer = ReactDOM.render(
            <OpenlayersLayer type="wms" options={options} map={map} />,
            document.getElementById("container")
        );
        expect(layer).toBeTruthy();
        expect(map.getLayers().getLength()).toBe(1);
        const originalSource = map.getLayers().item(0).getSource();

        // update with cropToProjectionExtent: false: must trigger layer recreation
        layer = ReactDOM.render(
            <OpenlayersLayer type="wms" options={{ ...options, cropToProjectionExtent: false }} map={map} />,
            document.getElementById("container")
        );
        expect(map.getLayers().getLength()).toBe(1);
        // a new source is created when the layer is recreated
        expect(map.getLayers().item(0).getSource()).toNotBe(originalSource);
    });

    it('wms layer is recreated when cropToProjectionExtent is re-enabled', () => {
        const options = {
            "type": "wms",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            "url": "http://sample.server/geoserver/wms",
            "cropToProjectionExtent": false
        };
        // create layer with cropToProjectionExtent disabled
        let layer = ReactDOM.render(
            <OpenlayersLayer type="wms" options={options} map={map} />,
            document.getElementById("container")
        );
        expect(layer).toBeTruthy();
        expect(map.getLayers().getLength()).toBe(1);
        const originalSource = map.getLayers().item(0).getSource();

        // re-enable cropToProjectionExtent: must trigger layer recreation
        layer = ReactDOM.render(
            <OpenlayersLayer type="wms" options={{ ...options, cropToProjectionExtent: true }} map={map} />,
            document.getElementById("container")
        );
        expect(map.getLayers().getLength()).toBe(1);
        expect(map.getLayers().item(0).getSource()).toNotBe(originalSource);
    });

    it('dimensions triggers params change', () => {
        // this tests if dimension parameter changes, this triggers updateParams
        var options = {
            "type": "wms",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            "opacity": 1.0,
            "url": "http://sample.server/geoserver/wms",
            "params": {
                "cql_filter": "INCLUDE"
            }
        };
        // create layers
        var layer = ReactDOM.render(
            <OpenlayersLayer type="wms" observables={["cql_filter"]}
                options={options} map={map} />, document.getElementById("container"));
        expect(layer).toBeTruthy();
        let source = layer.layer.getSource();
        const oldKey = source.getKey();
        // count layers
        expect(map.getLayers().getLength()).toBe(1);

        expect(layer.layer.getSource()).toBeTruthy();
        expect(layer.layer.getSource().getParams()).toBeTruthy();
        expect(layer.layer.getSource().getParams().cql_filter).toBe("INCLUDE");

        layer = ReactDOM.render(
            <OpenlayersLayer type="wms" observables={["cql_filter"]}
                options={Object.assign({}, options, { params: { time: "2019-01-01T00:00:00Z", ...options.params } })} map={map} />, document.getElementById("container"));

        expect(source.getKey()).toNotBe(oldKey);
        expect(source.getParams().time).toBe("2019-01-01T00:00:00Z");
    });
    it('wms empty params not removed on update', () => {
        var options = {
            "type": "wms",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            "opacity": 1.0,
            "url": "http://sample.server/geoserver/wms",
            "params": {
                "cql_filter": "INCLUDE"
            }
        };
        // create layers
        var layer = ReactDOM.render(
            <OpenlayersLayer type="wms"
                options={options} map={map} />, document.getElementById("container"));

        expect(layer).toBeTruthy();
        // count layers
        expect(map.getLayers().getLength()).toBe(1);

        expect(layer.layer.getSource()).toBeTruthy();
        expect(layer.layer.getSource().getParams()).toBeTruthy();
        expect(layer.layer.getSource().getParams().STYLES).toBe("");

        layer = ReactDOM.render(
            <OpenlayersLayer type="wms"
                options={Object.assign({}, options, { format: "image/jpeg" })} map={map} />, document.getElementById("container"));

        expect(layer.layer.getSource().getParams().STYLES).toBe("");
    });
    it("test wms security token as bearer header", (done) => {
        const options = {
            type: "wms",
            visibility: true,
            name: "nurc:Arc_Sample",
            group: "Meteo",
            format: "image/png",
            opacity: 1.0,
            url: "/geoserver/wms"
        };
        ConfigUtils.setConfigProp('useAuthenticationRules', true);
        ConfigUtils.setConfigProp('authenticationRules', [
            {
                urlPattern: '.*geostore.*',
                method: 'bearer'
            }, {
                urlPattern: '\\/geoserver.*',
                method: 'bearer'
            }
        ]);

        setStore({
            getState: () => ({
                security: {
                    token: "########-####-####-####-###########"
                }
            })
        });
        // every tile is requested with its own GET
        mockAxios.onGet().replyOnce((config) => {
            expect(config.headers.Authorization).toBe("Bearer ########-####-####-####-###########");
            done();
            return [200, {data: {}}, {"content-type": "image/png"}];
        }).onGet().reply(200, {data: {}}, {"content-type": "image/png"});
        let layer = ReactDOM.render(<OpenlayersLayer
            type="wms"
            options={options}
            map={map}
            securityToken="########-####-####-####-###########" />, document.getElementById("container"));
        expect(layer).toBeTruthy();
        expect(map.getLayers().getLength()).toBe(1);
        expect(layer.layer.getSource()).toBeTruthy();
        expect(layer.layer.getSource().getParams()['ms2-authkey']).toBeFalsy();
    });
    it('test wms security token on SLD param', () => {
        const options = {
            type: "wms",
            visibility: true,
            name: "nurc:Arc_Sample",
            group: "Meteo",
            format: "image/png",
            opacity: 1.0,
            url: "/geoserver/wms",
            params: {
                SLD: "/geoserver/rest/sld?test1=aaa"
            }
        };
        ConfigUtils.setConfigProp('useAuthenticationRules', true);
        ConfigUtils.setConfigProp('authenticationRules', [
            {
                urlPattern: '.*geostore.*',
                method: 'bearer'
            }, {
                urlPattern: '\\/geoserver.*',
                authkeyParamName: 'ms2-authkey',
                method: 'authkey'
            }
        ]);

        setStore({
            getState: () => ({
                security: {
                    token: "########-####-####-####-###########"
                }
            })
        });
        let layer = ReactDOM.render(<OpenlayersLayer
            type="wms"
            options={options}
            map={map}
            securityToken="########-####-####-####-###########" />, document.getElementById("container"));

        expect(layer).toBeTruthy();
        expect(map.getLayers().getLength()).toBe(1);
        expect(layer.layer.getSource()).toBeTruthy();
        expect(layer.layer.getSource().getParams()['ms2-authkey']).toBe("########-####-####-####-###########");
        expect(layer.layer.getSource().getParams().SLD).toBe("/geoserver/rest/sld?test1=aaa&ms2-authkey=" + encodeURIComponent("########-####-####-####-###########"));
    });
    it('test wms security token', () => {
        const options = {
            type: "wms",
            visibility: true,
            name: "nurc:Arc_Sample",
            group: "Meteo",
            format: "image/png",
            opacity: 1.0,
            url: "/geoserver/wms"
        };
        ConfigUtils.setConfigProp('useAuthenticationRules', true);
        ConfigUtils.setConfigProp('authenticationRules', [
            {
                urlPattern: '.*geostore.*',
                method: 'bearer'
            }, {
                urlPattern: '\\/geoserver.*',
                authkeyParamName: 'ms2-authkey',
                method: 'authkey'
            }
        ]);

        setStore({
            getState: () => ({
                security: {
                    token: "########-####-####-####-###########"
                }
            })
        });
        let layer = ReactDOM.render(<OpenlayersLayer
            type="wms"
            options={options}
            map={map}
            securityToken="########-####-####-####-###########"/>, document.getElementById("container"));

        expect(layer).toBeTruthy();
        expect(map.getLayers().getLength()).toBe(1);
        expect(layer.layer.getSource()).toBeTruthy();
        expect(layer.layer.getSource().getParams()['ms2-authkey']).toBe("########-####-####-####-###########");

        layer = ReactDOM.render(<OpenlayersLayer
            type="wms"
            options={options}
            map={map}
            securityToken=""/>, document.getElementById("container"));
        expect(layer.layer.getSource().getParams()['ms2-authkey']).toBe(undefined);

        layer = ReactDOM.render(<OpenlayersLayer
            type="wms"
            options={options}
            map={map}
            securityToken="########-####-$$$$-####-###########"/>, document.getElementById("container"));

        expect(layer.layer.getSource().getParams()['ms2-authkey']).toBe("########-####-$$$$-####-###########");
    });

    it('test wmts initial visibility false', () => {
        const options = {
            type: 'wmts',
            visibility: false,
            name: 'nurc:Arc_Sample',
            group: 'Meteo',
            format: 'image/png',
            tileMatrixSet: [
                {
                    'TileMatrix': [],
                    'ows:Identifier': 'EPSG:900913',
                    'ows:SupportedCRS': 'urn:ogc:def:crs:EPSG::900913'
                }
            ],
            url: 'http://sample.server/geoserver/gwc/service/wmts'
        };

        const layer = ReactDOM.render(<OpenlayersLayer
            type="wmts"
            options={options}
            map={map}
        />, document.getElementById("container"));
        expect(layer.layer.getVisible()).toBe(false);
    });

    it('test wmts initial visibility true', () => {
        const options = {
            type: 'wmts',
            visibility: true,
            name: 'nurc:Arc_Sample',
            group: 'Meteo',
            format: 'image/png',
            tileMatrixSet: [
                {
                    'TileMatrix': [],
                    'ows:Identifier': 'EPSG:900913',
                    'ows:SupportedCRS': 'urn:ogc:def:crs:EPSG::900913'
                }
            ],
            url: 'http://sample.server/geoserver/gwc/service/wmts'
        };

        const layer = ReactDOM.render(<OpenlayersLayer
            type="wmts"
            options={options}
            map={map}
        />, document.getElementById("container"));
        expect(layer.layer.getVisible()).toBe(true);
    });

    it('test wmts custom attributions', () => {
        const options = {
            type: 'wmts',
            visibility: true,
            name: 'nurc:Arc_Sample',
            credits: {
                title: "<p>This is some Attribution <b>TEXT</b></p>"
            },
            group: 'Meteo',
            format: 'image/png',
            tileMatrixSet: [
                {
                    'TileMatrix': [],
                    'ows:Identifier': 'EPSG:900913',
                    'ows:SupportedCRS': 'urn:ogc:def:crs:EPSG::900913'
                }
            ],
            url: 'http://sample.server/geoserver/gwc/service/wmts'
        };
        const layer = ReactDOM.render(<OpenlayersLayer
            type="wmts"
            options={options}
            map={map}
        />, document.getElementById("container"));
        expect(layer.layer.getVisible()).toBe(true);
        expect(map.getLayers().item(0).getSource().getAttributions()()[0]).toBe(options.credits.title);
    });

    it('test wmts security token', () => {
        const options = {
            type: 'wmts',
            visibility: true,
            name: 'nurc:Arc_Sample',
            group: 'Meteo',
            format: 'image/png',
            tileMatrixSet: [
                {
                    'TileMatrix': [],
                    'ows:Identifier': 'EPSG:900913',
                    'ows:SupportedCRS': 'urn:ogc:def:crs:EPSG::900913'
                }
            ],
            url: '/geoserver/gwc/service/wmts'
        };
        ConfigUtils.setConfigProp('useAuthenticationRules', true);
        ConfigUtils.setConfigProp('authenticationRules', [
            {
                urlPattern: '.*geostore.*',
                method: 'bearer'
            }, {
                urlPattern: '\\/geoserver.*',
                authkeyParamName: 'ms2-authkey',
                method: 'authkey'
            }
        ]);

        setStore({
            getState: () => ({
                security: {
                    token: "########-####-####-####-###########"
                }
            })
        });
        let layer = ReactDOM.render(<OpenlayersLayer
            type="wmts"
            options={options}
            map={map}
            securityToken="########-####-####-####-###########"/>, document.getElementById("container"));

        expect(layer).toBeTruthy();
        expect(map.getLayers().getLength()).toBe(1);
        expect(layer.layer.getSource().getUrls().map(u => decodeURIComponent(u))).toEqual(["/geoserver/gwc/service/wmts?ms2-authkey=########-####-####-####-###########"]);

        layer = ReactDOM.render(<OpenlayersLayer
            type="wmts"
            options={options}
            map={map}
            securityToken=""/>, document.getElementById("container"));
        expect(layer).toBeTruthy();
        expect(map.getLayers().getLength()).toBe(1);
        expect(layer.layer.getSource().getUrls().map(u => decodeURIComponent(u))).toEqual(["/geoserver/gwc/service/wmts"]);


        layer = ReactDOM.render(<OpenlayersLayer
            type="wmts"
            options={options}
            map={map}
            securityToken="########-####-$$$$-####-###########"/>, document.getElementById("container"));

        expect(layer).toBeTruthy();
        expect(map.getLayers().getLength()).toBe(1);
        expect(layer.layer.getSource().getUrls().map(u => decodeURIComponent(u))).toEqual(["/geoserver/gwc/service/wmts?ms2-authkey=########-####-$$$$-####-###########"]);


    });

    it('test wmts REST allows querystring in url', () => {
        const options = {
            type: 'wmts',
            visibility: false,
            name: 'nurc:Arc_Sample',
            group: 'Meteo',
            format: 'image/png',
            requestEncoding: "RESTful",
            tileMatrixSet: [
                {
                    'TileMatrix': [],
                    'ows:Identifier': 'EPSG:900913',
                    'ows:SupportedCRS': 'urn:ogc:def:crs:EPSG::900913'
                }
            ],
            url: 'http://sample.server/geoserver/gwc/service/wmts?x={TileCol}'
        };

        const layer = ReactDOM.render(<OpenlayersLayer
            type="wmts"
            options={options}
            map={map}
        />, document.getElementById("container"));
        expect(decodeURIComponent(layer.layer.getSource().getUrls()[0])).toContain(["?x={TileCol}"]);
    });
    it('test wmts custom resolutions', () => {
        const tileMatrix = [{
            "ows:Identifier": "0",
            "ScaleDenominator": "17471320.75089746",
            "TopLeftCorner": "-46133.17 6301219.54",
            "TileWidth": "256",
            "TileHeight": "256",
            "MatrixWidth": "1",
            "MatrixHeight": "1"
        },
        {
            "ows:Identifier": "1",
            "ScaleDenominator": "8735660.37544873",
            "TopLeftCorner": "-46133.17 6301219.54",
            "TileWidth": "256",
            "TileHeight": "256",
            "MatrixWidth": "2",
            "MatrixHeight": "2"
        },
        {
            "ows:Identifier": "2",
            "ScaleDenominator": "4367830.187724365",
            "TopLeftCorner": "-46133.17 6301219.54",
            "TileWidth": "256",
            "TileHeight": "256",
            "MatrixWidth": "4",
            "MatrixHeight": "4"
        },
        {
            "ows:Identifier": "3",
            "ScaleDenominator": "2183915.0938621825",
            "TopLeftCorner": "-46133.17 6301219.54",
            "TileWidth": "256",
            "TileHeight": "256",
            "MatrixWidth": "8",
            "MatrixHeight": "8"
        }];
        const options = {
            type: 'wmts',
            visibility: false,
            name: 'nurc:Arc_Sample',
            group: 'Meteo',
            format: 'image/png',
            requestEncoding: "RESTful",
            tileMatrixSet: [
                {
                    'ows:Identifier': 'EPSG:3857',
                    'ows:SupportedCRS': 'urn:ogc:def:crs:EPSG::3857',
                    TileMatrix: tileMatrix
                }
            ],
            url: 'http://sample.server/geoserver/gwc/service/wmts'
        };
        ReactDOM.render(<OpenlayersLayer
            type="wmts"
            options={options}
            map={map}
        />, document.getElementById("container"));
        const wmtsLayer = map.getLayers().item(0);
        const metersPerUnit = get("EPSG:3857").getMetersPerUnit();

        const expectedResolutions = tileMatrix.map(matrix => Number(matrix.ScaleDenominator) * 0.28E-3 / metersPerUnit);
        wmtsLayer.getSource().getTileGrid().getResolutions().map((v, i) => expect(v).toBe(expectedResolutions[i]));
    });
    it('Openlayers requires the resolutions to be sorted', () => {
        const tileMatrix = [{
            "ows:Identifier": "0",
            "ScaleDenominator": "17471320.75089746",
            "TopLeftCorner": "-46133.17 6301219.54",
            "TileWidth": "256",
            "TileHeight": "256",
            "MatrixWidth": "1",
            "MatrixHeight": "1"
        },
        {
            "ows:Identifier": "2",
            "ScaleDenominator": "4367830.187724365",
            "TopLeftCorner": "-46133.17 6301219.54",
            "TileWidth": "256",
            "TileHeight": "256",
            "MatrixWidth": "4",
            "MatrixHeight": "4"
        },
        {
            "ows:Identifier": "1",
            "ScaleDenominator": "8735660.37544873",
            "TopLeftCorner": "-46133.17 6301219.54",
            "TileWidth": "256",
            "TileHeight": "256",
            "MatrixWidth": "2",
            "MatrixHeight": "2"
        },
        {
            "ows:Identifier": "3",
            "ScaleDenominator": "2183915.0938621825",
            "TopLeftCorner": "-46133.17 6301219.54",
            "TileWidth": "256",
            "TileHeight": "256",
            "MatrixWidth": "8",
            "MatrixHeight": "8"
        }];
        const options = {
            type: 'wmts',
            visibility: false,
            name: 'nurc:Arc_Sample',
            group: 'Meteo',
            format: 'image/png',
            requestEncoding: "RESTful",
            tileMatrixSet: [
                {
                    'ows:Identifier': 'EPSG:3857',
                    'ows:SupportedCRS': 'urn:ogc:def:crs:EPSG::3857',
                    TileMatrix: tileMatrix
                }
            ],
            url: 'http://sample.server/geoserver/gwc/service/wmts'
        };
        ReactDOM.render(<OpenlayersLayer
            type="wmts"
            options={options}
            map={map}
        />, document.getElementById("container"));
        const wmtsLayer = map.getLayers().item(0);
        const metersPerUnit = get("EPSG:3857").getMetersPerUnit();
        const sortedTileMatrix = [...tileMatrix].sort((a, b) => Number(b.ScaleDenominator) - Number(a.ScaleDenominator));
        const expectedResolutions = sortedTileMatrix.map(matrix => Number(matrix.ScaleDenominator) * 0.28E-3 / metersPerUnit);
        const tileGrid = wmtsLayer.getSource().getTileGrid();

        const resolutions = tileGrid.getResolutions();
        expect(resolutions.length).toBe(expectedResolutions.length);
        resolutions.map((v, i) => expect(v).toBe(expectedResolutions[i]));
    });
    it('limited Ids array should provide the same number resolutions, sizes (that have to match), even with wrong sorting...', () => {
        const tileMatrix = [{
            "ows:Identifier": "0",
            "ScaleDenominator": "17471320.75089746",
            "TopLeftCorner": "-46133.17 6301219.54",
            "TileWidth": "256",
            "TileHeight": "256",
            "MatrixWidth": "1",
            "MatrixHeight": "1"
        },
        {
            "ows:Identifier": "2",
            "ScaleDenominator": "4367830.187724365",
            "TopLeftCorner": "-46133.17 6301219.54",
            "TileWidth": "256",
            "TileHeight": "256",
            "MatrixWidth": "4",
            "MatrixHeight": "4"
        },
        {
            "ows:Identifier": "1",
            "ScaleDenominator": "8735660.37544873",
            "TopLeftCorner": "-46133.17 6301219.54",
            "TileWidth": "256",
            "TileHeight": "256",
            "MatrixWidth": "2",
            "MatrixHeight": "2"
        },
        {
            "ows:Identifier": "3",
            "ScaleDenominator": "2183915.0938621825",
            "TopLeftCorner": "-46133.17 6301219.54",
            "TileWidth": "256",
            "TileHeight": "256",
            "MatrixWidth": "8",
            "MatrixHeight": "8"
        }];
        const options = {
            type: 'wmts',
            visibility: false,
            name: 'nurc:Arc_Sample',
            group: 'Meteo',
            format: 'image/png',
            requestEncoding: "RESTful",
            matrixIds: {
                'EPSG:3857': [{
                    identifier: '0'
                }, {
                    identifier: '1'
                }]
            },
            tileMatrixSet: [
                {
                    'ows:Identifier': 'EPSG:3857',
                    'ows:SupportedCRS': 'urn:ogc:def:crs:EPSG::3857',
                    TileMatrix: tileMatrix
                }
            ],
            url: 'http://sample.server/geoserver/gwc/service/wmts'
        };
        ReactDOM.render(<OpenlayersLayer
            type="wmts"
            options={options}
            map={map}
        />, document.getElementById("container"));
        const wmtsLayer = map.getLayers().item(0);
        const metersPerUnit = get("EPSG:3857").getMetersPerUnit();
        const sortedTileMatrix = [...tileMatrix].sort((a, b) => Number(b.ScaleDenominator) - Number(a.ScaleDenominator));
        const expectedResolutions = sortedTileMatrix.map(matrix => Number(matrix.ScaleDenominator) * 0.28E-3 / metersPerUnit);
        const tileGrid = wmtsLayer.getSource().getTileGrid();
        const resolutions = tileGrid.getResolutions();
        expect(resolutions.length).toBe(2);
        resolutions.map((v, i) => expect(v).toBe(expectedResolutions[i]));
        // check the matrixids and resolutions match in order
        tileGrid.getMatrixIds().map((id, idx) => expect(id).toEqual(sortedTileMatrix[idx]["ows:Identifier"]));
    });
    it('test wmts custom crs', () => {
        const tileMatrix = [{
            "ows:Identifier": "0",
            "ScaleDenominator": "17471320.75089746",
            "TopLeftCorner": "-46133.17 6301219.54",
            "TileWidth": "256",
            "TileHeight": "256",
            "MatrixWidth": "1",
            "MatrixHeight": "1"
        },
        {
            "ows:Identifier": "1",
            "ScaleDenominator": "8735660.37544873",
            "TopLeftCorner": "-46133.17 6301219.54",
            "TileWidth": "256",
            "TileHeight": "256",
            "MatrixWidth": "2",
            "MatrixHeight": "2"
        },
        {
            "ows:Identifier": "2",
            "ScaleDenominator": "4367830.187724365",
            "TopLeftCorner": "-46133.17 6301219.54",
            "TileWidth": "256",
            "TileHeight": "256",
            "MatrixWidth": "4",
            "MatrixHeight": "4"
        },
        {
            "ows:Identifier": "3",
            "ScaleDenominator": "2183915.0938621825",
            "TopLeftCorner": "-46133.17 6301219.54",
            "TileWidth": "256",
            "TileHeight": "256",
            "MatrixWidth": "8",
            "MatrixHeight": "8"
        }];
        const options = {
            type: 'wmts',
            visibility: false,
            name: 'nurc:Arc_Sample',
            group: 'Meteo',
            format: 'image/png',
            requestEncoding: "RESTful",
            srs: "EPSG:25832",
            tileMatrixSet: [
                {
                    'ows:Identifier': 'EPSG:25832',
                    'ows:SupportedCRS': 'urn:ogc:def:crs:EPSG::25832',
                    TileMatrix: tileMatrix
                }
            ],
            url: 'http://sample.server/geoserver/gwc/service/wmts'
        };
        expect(Layers.isCompatible("wmts", options)).toBe(true);
    });
    it('test cql_filter param to be passed to the layer object', () => {
        const options = {
            type: "wms",
            visibility: true,
            name: "nurc:Arc_Sample",
            group: "Meteo",
            format: "image/png",
            opacity: 1.0,
            url: "http://sample.server/geoserver/wms",
            params: {
                CQL_FILTER: "prop = 'value'"
            }
        };

        let layer = ReactDOM.render(<OpenlayersLayer
            type="wms"
            options={options}
            map={map}
        />, document.getElementById("container"));

        expect(layer).toBeTruthy();
        expect(layer.layer.getSource().getParams().CQL_FILTER).toBe("prop = 'value'");
    });
    it('test crossOrigin is applied to tiled wms', () => {
        const options = {
            type: "wms",
            visibility: true,
            name: "nurc:Arc_Sample",
            group: "Meteo",
            format: "image/png",
            opacity: 1.0,
            singleTile: false,
            crossOrigin: "Anonymous",
            url: "http://sample.server/geoserver/wms",
            params: {
                CQL_FILTER: "prop = 'value'"
            }
        };

        let layer = ReactDOM.render(<OpenlayersLayer
            type="wms"
            options={options}
            map={map}
        />, document.getElementById("container"));

        expect(layer).toBeTruthy();
        expect(layer.layer.getSource().crossOrigin).toBe("Anonymous");
    });
    it('test crossOrigin is applied to single tile wms', () => {
        const options = {
            type: "wms",
            visibility: true,
            name: "nurc:Arc_Sample",
            group: "Meteo",
            format: "image/png",
            opacity: 1.0,
            singleTile: true,
            crossOrigin: "Anonymous",
            url: "http://sample.server/geoserver/wms",
            params: {
                CQL_FILTER: "prop = 'value'"
            }
        };

        let layer = ReactDOM.render(<OpenlayersLayer
            type="wms"
            options={options}
            map={map}
        />, document.getElementById("container"));

        expect(layer).toBeTruthy();
        expect(layer.layer.getSource().crossOrigin_).toBe("Anonymous");
    });
    it('test filterObj param to be transformed in cql_filter', () => {
        const options = {
            type: "wms",
            visibility: true,
            name: "nurc:Arc_Sample",
            group: "Meteo",
            format: "image/png",
            opacity: 1.0,
            url: "http://sample.server/geoserver/wms",
            filterObj: {
                filterFields: [
                    {
                        groupId: 1,
                        attribute: "prop2",
                        exception: null,
                        operator: "=",
                        rowId: "3",
                        type: "number",
                        value: "value2"
                    }],
                groupFields: [{
                    id: 1,
                    index: 0,
                    logic: "OR"
                }]
            }
        };

        let layer = ReactDOM.render(<OpenlayersLayer
            type="wms"
            options={options}
            map={map}
        />, document.getElementById("container"));

        expect(layer).toBeTruthy();

        expect(layer.layer.getSource().getParams().CQL_FILTER).toBe("(\"prop2\" = 'value2')");
    });
    it('test reset of cql_filter (after filterObj gets removed)', () => {
        const options = {
            type: "wms",
            visibility: true,
            name: "nurc:Arc_Sample",
            group: "Meteo",
            format: "image/png",
            opacity: 1.0,
            url: "http://sample.server/geoserver/wms",
            filterObj: {
                filterFields: [
                    {
                        groupId: 1,
                        attribute: "prop2",
                        exception: null,
                        operator: "=",
                        rowId: "3",
                        type: "number",
                        value: "value2"
                    }],
                groupFields: [{
                    id: 1,
                    index: 0,
                    logic: "OR"
                }]
            }
        };
        let layer = ReactDOM.render(<OpenlayersLayer
            type="wms"
            options={options}
            map={map}
        />, document.getElementById("container"));
        expect(layer).toBeTruthy();
        expect(layer.layer.getSource().getParams().CQL_FILTER).toBe("(\"prop2\" = 'value2')");
        layer = ReactDOM.render(<OpenlayersLayer
            type="wms"
            options={{...options, filterObj: undefined}}
            map={map}
        />, document.getElementById("container"));
        expect(layer).toBeTruthy();
        expect(layer.layer.getSource().getParams().CQL_FILTER).toBe(undefined);
    });

    it('test filterObj and cql_filter combination (featuregrid active filter use this combination)', () => {
        const options = {
            type: "wms",
            visibility: true,
            name: "nurc:Arc_Sample",
            group: "Meteo",
            format: "image/png",
            opacity: 1.0,
            url: "http://sample.server/geoserver/wms",
            params: {
                CQL_FILTER: "prop = 'value'"
            },
            filterObj: {
                filterFields: [
                    {
                        groupId: 1,
                        attribute: "prop2",
                        exception: null,
                        operator: "=",
                        rowId: "3",
                        type: "number",
                        value: "value2"
                    }],
                groupFields: [{
                    id: 1,
                    index: 0,
                    logic: "OR"
                }]
            }
        };

        let layer = ReactDOM.render(<OpenlayersLayer
            type="wms"
            options={options}
            map={map}
        />, document.getElementById("container"));

        expect(layer).toBeTruthy();

        expect(layer.layer.getSource().getParams().CQL_FILTER).toBe("((\"prop2\" = 'value2')) AND (prop = 'value')");
    });


    it('test wmts vector formats', () => {

        const options = {
            type: 'wmts',
            visibility: true,
            name: 'osm:vector_tile',
            group: 'Vector',
            tileMatrixSet: [
                {
                    'TileMatrix': [],
                    'ows:Identifier': 'EPSG:900913',
                    'ows:SupportedCRS': 'urn:ogc:def:crs:EPSG::900913'
                }
            ],
            url: 'http://sample.server/geoserver/gwc/service/wmts'
        };

        const GeoJSON = 'application/json;type=geojson';
        let layer = ReactDOM.render(<OpenlayersLayer
            type="wmts"
            options={{
                ...options,
                format: GeoJSON
            }}
            map={map}/>, document.getElementById("container"));

        expect(layer).toBeTruthy();
        expect(map.getLayers().getLength()).toBe(1);
        expect(layer.layer.constructor.name).toBe('VectorTileLayer');
        expect(layer.layer.getSource().format_.constructor.name).toBe('GeoJSON');


        const MVT = 'application/vnd.mapbox-vector-tile';
        layer = ReactDOM.render(<OpenlayersLayer
            type="wmts"
            options={{
                ...options,
                format: MVT
            }}
            map={map}/>, document.getElementById("container"));

        expect(layer).toBeTruthy();
        expect(map.getLayers().getLength()).toBe(1);
        expect(layer.layer.constructor.name).toBe('VectorTileLayer');
        expect(layer.layer.getSource().format_.constructor.name).toBe('MVT');

        const TopoJSON = 'application/json;type=topojson';
        layer = ReactDOM.render(<OpenlayersLayer
            type="wmts"
            options={{
                ...options,
                format: TopoJSON
            }}
            map={map}/>, document.getElementById("container"));

        expect(layer).toBeTruthy();
        expect(map.getLayers().getLength()).toBe(1);
        expect(layer.layer.constructor.name).toBe('VectorTileLayer');
        expect(layer.layer.getSource().format_.constructor.name).toBe('TopoJSON');

    });
    // ******************************
    // WFS
    // ******************************
    const SAMPLE_FEATURE_COLLECTION = {
        "type": "FeatureCollection",
        "totalFeatures": 6,
        "features": [
            {
                "type": "Feature",
                "id": "poi.1",
                "geometry": {
                    "type": "Point",
                    "coordinates": [
                        -74.0104611,
                        40.70758763
                    ]
                },
                "properties": {
                    "NAME": "museam"
                }
            }
        ],
        "crs": {
            "type": "name",
            "properties": {
                "name": "urn:ogc:def:crs:EPSG::4326"
            }
        }
    };
    it('render wfs layer', (done) => {
        mockAxios.onGet().reply(r => {
            expect(r.url.indexOf('SAMPLE_URL') >= 0 ).toBeTruthy();
            return [200, SAMPLE_FEATURE_COLLECTION];
        });
        const options = {
            type: 'wfs',
            visibility: true,
            url: 'SAMPLE_URL',
            name: 'osm:vector_tile'
        };
        let layer;
        map.on('rendercomplete', () => {
            if (layer.layer.getSource().getFeatures().length > 0) {
                const f = layer.layer.getSource().getFeatures()[0];
                expect(f.getGeometry().getCoordinates()[0]).toBe(SAMPLE_FEATURE_COLLECTION.features[0].geometry.coordinates[0]);
                expect(f.getGeometry().getCoordinates()[1]).toBe(SAMPLE_FEATURE_COLLECTION.features[0].geometry.coordinates[1]);
                done();
            }
        });
        // first render
        layer = ReactDOM.render(<OpenlayersLayer
            type="wfs"
            options={{
                ...options
            }}
            map={map} />, document.getElementById("container"));
        expect(layer.layer.getSource()).toBeTruthy();
    });
    it('reloads a wfs layer when its URL changes', (done) => {
        mockAxios.onGet().reply(200, { ...SAMPLE_FEATURE_COLLECTION, features: [] });
        const options = {
            type: 'wfs',
            visibility: true,
            url: 'OLD_SAMPLE_URL',
            name: 'osm:vector_tile'
        };
        let layer = ReactDOM.render(<OpenlayersLayer
            type="wfs"
            options={options}
            map={map} />, document.getElementById("container"));
        waitFor(() => expect(mockAxios.history.get.some(({ url }) => url.includes('OLD_SAMPLE_URL'))).toBeTruthy())
            .then(() => {
                layer = ReactDOM.render(<OpenlayersLayer
                    type="wfs"
                    options={{ ...options, url: 'NEW_SAMPLE_URL' }}
                    map={map} />, document.getElementById("container"));
                return waitFor(() => expect(mockAxios.history.get.some(({ url }) => url.includes('NEW_SAMPLE_URL'))).toBeTruthy());
            })
            .then(() => {
                expect(layer.layer.getSource()).toBeTruthy();
                done();
            })
            .catch(done);
    });
    it('render wfs layer with legacy style', (done) => {
        mockAxios.onGet().reply(r => {
            expect(r.url.indexOf('SAMPLE_URL') >= 0 ).toBeTruthy();
            return [200, SAMPLE_FEATURE_COLLECTION];
        });
        const options = {
            type: 'wfs',
            visibility: true,
            url: 'SAMPLE_URL',
            name: 'osm:vector_tile',
            style: {
                color: 'rgba(0, 0, 255, 1)',
                fillColor: 'rgba(0, 0, 255, 0.1)',
                fillOpacity: 0.1,
                opacity: 1,
                radius: 10,
                weight: 1
            }
        };
        let layer;
        map.on('rendercomplete', () => {
            if (layer.layer.getSource().getFeatures().length > 0) {
                const f = layer.layer.getSource().getFeatures()[0];
                expect(f.getGeometry().getCoordinates()[0]).toBe(SAMPLE_FEATURE_COLLECTION.features[0].geometry.coordinates[0]);
                expect(f.getGeometry().getCoordinates()[1]).toBe(SAMPLE_FEATURE_COLLECTION.features[0].geometry.coordinates[1]);
                done();
            }
        });
        // first render
        layer = ReactDOM.render(<OpenlayersLayer
            type="wfs"
            options={{
                ...options
            }}
            map={map} />, document.getElementById("container"));
        expect(layer.layer.getSource()).toBeTruthy();
    });
    it('render wfs layer with error', () => {
        mockAxios.onGet().reply(r => {
            expect(r.url.indexOf('SAMPLE_URL') >= 0 ).toBeTruthy();
            return [200, "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n" +
            "<ows:ExceptionReport xmlns:xsi=\"http://www.w3.org/2001/XMLSchema-instance\">\n" +
            "  <ows:Exception exceptionCode=\"InvalidParameterValue\" locator=\"srsname\">\n" +
            "    <ows:ExceptionText>msWFSGetFeature(): WFS server error. Invalid GetFeature Request</ows:ExceptionText>\n" +
            "  </ows:Exception>\n" +
            "</ows:ExceptionReport>"];
        });
        const options = {
            type: 'wfs',
            visibility: true,
            url: 'SAMPLE_URL',
            name: 'osm:vector_tile'
        };
        const layer = ReactDOM.render(<OpenlayersLayer
            type="wfs"
            options={{
                ...options
            }}
            map={map} />, document.getElementById("container"));
        expect(layer.layer.getSource()).toBeTruthy();
        layer.layer.getSource().on('vectorerror', (e)=>{
            expect(e).toBeTruthy();
        });
    });
    it('test second render wfs layer', (done) => {
        let clearCalled = false;
        mockAxios.onGet().reply(r => {
            // catch second rendering with params
            if (r.url.indexOf("CQL_FILTER=INCLUDE") > 0) {
                expect(clearCalled).toBeTruthy();
                return [200, SAMPLE_FEATURE_COLLECTION];
            }
            // first render returns empty features
            return [200, { ...SAMPLE_FEATURE_COLLECTION, features: []}];
        });
        const options = {
            type: 'wfs',
            visibility: true,
            url: 'SAMPLE_URL',
            name: 'osm:vector_tile'
        };
        // first render
        let layer = ReactDOM.render(<OpenlayersLayer
            type="wfs"
            options={{
                ...options
            }}
            map={map} />, document.getElementById("container"));
        expect(layer.layer.getSource()).toBeTruthy();
        layer.layer.getSource().on('clear', (a) => {
            expect(a).toBeTruthy();
            clearCalled = true;
        });
        map.on('rendercomplete', () => {
            if (layer.layer.getSource().getFeatures().length > 0) {
                const f = layer.layer.getSource().getFeatures()[0];
                expect(f.getGeometry().getCoordinates()[0]).toBe(SAMPLE_FEATURE_COLLECTION.features[0].geometry.coordinates[0]);
                expect(f.getGeometry().getCoordinates()[1]).toBe(SAMPLE_FEATURE_COLLECTION.features[0].geometry.coordinates[1]);
                done();
            }
        });
        // second render with custom params
        layer = ReactDOM.render(<OpenlayersLayer
            type="wfs"
            options={{
                ...options,
                params: { "CQL_FILTER": "INCLUDE" }
            }}
            map={map} />, document.getElementById("container"));
    });
    it('reloads a wfs layer with the new service name', (done) => {
        mockAxios.onGet().reply(() => [200, SAMPLE_FEATURE_COLLECTION]);
        const options = {
            id: 'wfs-name-change',
            type: 'wfs',
            visibility: true,
            url: 'SAMPLE_URL',
            name: 'osm:old_name'
        };
        ReactDOM.render(<OpenlayersLayer
            type="wfs"
            options={options}
            map={map}/>, document.getElementById("container"));

        waitFor(() => expect(mockAxios.history.get.some(({url}) =>
            decodeURIComponent(url).includes('typeName=osm:old_name'))).toBe(true))
            .then(() => {
                ReactDOM.render(<OpenlayersLayer
                    type="wfs"
                    options={{...options, title: 'Unchanged reload behavior', name: 'osm:new_name'}}
                    map={map}/>, document.getElementById("container"));
                return waitFor(() => expect(mockAxios.history.get.some(({url}) =>
                    decodeURIComponent(url).includes('typeName=osm:new_name'))).toBe(true));
            })
            .then(() => done())
            .catch(done);
    });
    it('render wfs layer with FilterObj', (done) => {
        mockAxios.onGet().reply(r => {
            expect(r.url.indexOf('SAMPLE_URL') >= 0).toBeTruthy();
            const params = r.url.split("?")[1].split("&");
            const filterParam = params.filter(p => p.indexOf("CQL_FILTER") === 0)[0];
            if (filterParam) {
                const filterValue = decodeURIComponent(filterParam.split("=")[1]);
                expect(filterValue).toEqual((`("prop2" = 'value2')`));
                setTimeout( () => done(), 10);
                return [200, { ...SAMPLE_FEATURE_COLLECTION, features: [] }];
            }
            return [200, SAMPLE_FEATURE_COLLECTION];
        });
        const options = {
            type: 'wfs',
            visibility: true,
            url: 'SAMPLE_URL',
            name: 'osm:vector_tile',
            filterObj: {
                filterFields: [
                    {
                        groupId: 1,
                        attribute: "prop2",
                        exception: null,
                        operator: "=",
                        rowId: "3",
                        type: "number",
                        value: "value2"
                    }],
                groupFields: [{
                    id: 1,
                    index: 0,
                    logic: "OR"
                }]
            }
        };
        let layer;

        // first render
        layer = ReactDOM.render(<OpenlayersLayer
            type="wfs"
            options={{
                ...options
            }}
            map={map} />, document.getElementById("container"));
        expect(layer.layer.getSource()).toBeTruthy();
    });

    it('should apply native ol min and max resolution on wms layer', () => {
        const minResolution = 1222; // ~ zoom 7 Web Mercator
        const maxResolution = 39135; // ~ zoom 2 Web Mercator
        const resolutions = getResolutions();
        const options = {
            type: 'wms',
            visibility: true,
            name: 'nurc:Arc_Sample',
            group: 'Meteo',
            format: 'image/png8',
            url: 'http://localhost:8080/geoserver/wms'
        };
        let layer = ReactDOM.render(
            <OpenlayersLayer
                type="wms"
                options={{
                    ...options,
                    minResolution,
                    maxResolution
                }}
                map={map}
                resolutions={resolutions}
            />, document.getElementById("container"));

        expect(layer.layer).toBeTruthy();
        expect(layer.layer.getMinResolution()).toBe(minResolution);
        expect(layer.layer.getMaxResolution()).toBe(maxResolution);

        layer = ReactDOM.render(
            <OpenlayersLayer
                type="wms"
                options={options}
                map={map}
                resolutions={resolutions}
            />, document.getElementById("container"));

        expect(layer.layer.getMinResolution()).toBe(0);
        expect(layer.layer.getMaxResolution()).toBe(Infinity);
    });

    it('should apply native ol min and max resolution on wmts layer', () => {
        const minResolution = 1222; // ~ zoom 7 Web Mercator
        const maxResolution = 39135; // ~ zoom 2 Web Mercator
        const resolutions = getResolutions();
        const options = {
            type: 'wmts',
            visibility: true,
            name: 'nurc:Arc_Sample',
            group: 'Meteo',
            format: 'image/png8',
            url: 'http://localhost:8080/geoserver/gwc/service/wmts',
            tileMatrixSet: [
                {
                    "TileMatrix": [],
                    "ows:Identifier": "EPSG:900913",
                    "ows:SupportedCRS": "urn:ogc:def:crs:EPSG::900913"
                }
            ]
        };
        let layer = ReactDOM.render(
            <OpenlayersLayer
                type="wmts"
                options={{
                    ...options,
                    minResolution,
                    maxResolution
                }}
                map={map}
                resolutions={resolutions}
            />, document.getElementById("container"));

        expect(layer.layer).toBeTruthy();
        expect(layer.layer.getMinResolution()).toBe(minResolution);
        expect(layer.layer.getMaxResolution()).toBe(maxResolution);

        layer = ReactDOM.render(
            <OpenlayersLayer
                type="wmts"
                options={options}
                map={map}
                resolutions={resolutions}
            />, document.getElementById("container"));

        expect(layer.layer.getMinResolution()).toBe(0);
        expect(layer.layer.getMaxResolution()).toBe(Infinity);
    });

    it('wmts layer falls back to valid tileGrid when TileMatrix is empty', () => {
        const options = {
            type: 'wmts',
            visibility: true,
            name: 'gs:spearfish_roads',
            format: 'image/png',
            srs: 'EPSG:4326',
            url: 'http://localhost:8080/geoserver/gwc/service/wmts',
            tileMatrixSet: [
                {
                    TileMatrix: [],
                    'ows:Identifier': 'EPSG:4326',
                    'ows:SupportedCRS': 'urn:ogc:def:crs:EPSG::4326'
                }
            ]
        };
        ReactDOM.render(
            <OpenlayersLayer
                type="wmts"
                options={options}
                map={map}
            />, document.getElementById("container"));

        const wmtsLayer = map.getLayers().item(0);
        const tileGrid = wmtsLayer.getSource().getTileGrid();
        expect(tileGrid.getResolutions().length > 0).toBe(true);
        expect(tileGrid.getOrigin(0)).toBeTruthy();
        expect(tileGrid.getTileRangeForExtentAndZ([0, 0, 10, 10], 0)).toBeTruthy();
    });

    it('should apply native ol min and max resolution on wfs layer', (done) => {
        mockAxios.onGet().reply(r => {
            expect(r.url.indexOf('SAMPLE_URL') >= 0 ).toBeTruthy();
            return [200, SAMPLE_FEATURE_COLLECTION];
        });
        const minResolution = 1222; // ~ zoom 7 Web Mercator
        const maxResolution = 39135; // ~ zoom 2 Web Mercator
        const resolutions = getResolutions();
        const options = {
            type: 'wfs',
            visibility: true,
            url: 'SAMPLE_URL',
            name: 'osm:vector_tile'
        };
        let layer;
        map.on('rendercomplete', () => {
            if (layer.layer.getSource().getFeatures().length > 0) {
                expect(layer.layer.getMinResolution()).toBe(minResolution);
                expect(layer.layer.getMaxResolution()).toBe(maxResolution);
                done();
            }
        });
        // first render
        layer = ReactDOM.render(<OpenlayersLayer
            type="wfs"
            options={{
                ...options,
                minResolution,
                maxResolution
            }}
            map={map}
            resolutions={resolutions}/>, document.getElementById("container"));
        expect(layer.layer.getSource()).toBeTruthy();
    });

    describe('WFS', () => {
        // this function create a WFS layer with the given options.
        const createWFSLayerTest = (options, done, onRenderComplete = () => {}, checkFeatures = true) => {
            let layer;
            map.on('rendercomplete', () => {
                if (layer.layer.getSource().getFeatures().length > 0 && checkFeatures) {
                    const f = layer.layer.getSource().getFeatures()[0];
                    expect(f.getGeometry().getCoordinates()[0]).toBe(SAMPLE_FEATURE_COLLECTION.features[0].geometry.coordinates[0]);
                    expect(f.getGeometry().getCoordinates()[1]).toBe(SAMPLE_FEATURE_COLLECTION.features[0].geometry.coordinates[1]);
                    onRenderComplete(layer);
                }
                done();
            });
            // first render
            layer = ReactDOM.render(<OpenlayersLayer
                type="wfs"
                options={{
                    ...options
                }}
                map={map} />, document.getElementById("container"));
            expect(layer.layer.getSource()).toBeTruthy();
        };
        [ServerTypes.NO_VENDOR, ServerTypes.QGIS].forEach(serverType => describe(`serverType: ${serverType}`, () => {
            it('test basic post request', (done) => {
                mockAxios.onPost().reply(({
                    url,
                    data,
                    method
                }) => {
                    expect(url.indexOf('SAMPLE_URL') >= 0).toBeTruthy();
                    expect(method).toBe('post');
                    expect(data).toContain('<wfs:GetFeature');
                    expect(data).toContain('<wfs:Query typeName="osm:vector_tile"');
                    return [200, SAMPLE_FEATURE_COLLECTION];
                });
                createWFSLayerTest({
                    type: 'wfs',
                    visibility: true,
                    url: 'SAMPLE_URL',
                    name: 'osm:vector_tile',
                    serverType
                }, done);
            });
            it('reloads a layer with the new typeName', (done) => {
                mockAxios.onPost().reply(200, SAMPLE_FEATURE_COLLECTION);
                const options = {
                    id: 'wfs-no-vendor-name-change',
                    type: 'wfs',
                    visibility: true,
                    url: 'SAMPLE_URL',
                    name: 'osm:old_name',
                    serverType
                };
                ReactDOM.render(<OpenlayersLayer
                    type="wfs"
                    options={options}
                    map={map}/>, document.getElementById("container"));

                waitFor(() => expect(mockAxios.history.post.some(({data}) =>
                    data.includes('typeName="osm:old_name"'))).toBe(true))
                    .then(() => {
                        ReactDOM.render(<OpenlayersLayer
                            type="wfs"
                            options={{...options, name: 'osm:new_name'}}
                            map={map}/>, document.getElementById("container"));
                        return waitFor(() => expect(mockAxios.history.post.some(({data}) =>
                            data.includes('typeName="osm:new_name"'))).toBe(true));
                    })
                    .then(() => done())
                    .catch(done);
            });
            it('test layerFilter', (done) => {
                mockAxios.onPost().reply(({
                    url,
                    data,
                    method
                }) => {
                    expect(url.indexOf('SAMPLE_URL') >= 0).toBeTruthy();
                    expect(method).toBe('post');
                    expect(data).toContain('<wfs:GetFeature');
                    expect(data).toContain('<wfs:Query typeName="osm:vector_tile"');
                    expect(data).toContain(
                        '<ogc:Filter>'
                            + '<ogc:PropertyIsEqualTo><ogc:PropertyName>a</ogc:PropertyName><ogc:Literal>1</ogc:Literal></ogc:PropertyIsEqualTo>'
                    + '</ogc:Filter>');

                    return [200, SAMPLE_FEATURE_COLLECTION];
                });
                createWFSLayerTest({
                    type: 'wfs',
                    visibility: true,
                    url: 'SAMPLE_URL',
                    name: 'osm:vector_tile',
                    serverType,
                    layerFilter: {
                        filters: [{
                            format: 'cql',
                            body: 'a = 1'
                        }]
                    }
                }, done);
            });
            it('test strategy "bbox"', (done) => {
                mockAxios.onPost().reply(({
                    url,
                    data,
                    method
                }) => {
                    expect(url.indexOf('SAMPLE_URL') >= 0).toBeTruthy();
                    expect(method).toBe('post');
                    expect(data).toContain('<wfs:GetFeature');
                    expect(data).toContain('<wfs:Query typeName="osm:vector_tile"');
                    expect(data).toContain('<ogc:PropertyIsEqualTo><ogc:PropertyName>a</ogc:PropertyName><ogc:Literal>1</ogc:Literal></ogc:PropertyIsEqualTo>');
                    expect(data).toContain('<ogc:BBOX>');

                    return [200, SAMPLE_FEATURE_COLLECTION];
                });
                createWFSLayerTest({
                    type: 'wfs',
                    visibility: true,
                    url: 'SAMPLE_URL',
                    strategy: 'bbox',
                    name: 'osm:vector_tile',
                    serverType,
                    layerFilter: {
                        filters: [{
                            format: 'cql',
                            body: 'a = 1'
                        }]
                    }
                }, done);
            });
            it('test strategy "tile"', (done) => {
                mockAxios.onPost().reply(({
                    url,
                    data,
                    method
                }) => {
                    expect(url.indexOf('SAMPLE_URL') >= 0).toBeTruthy();
                    expect(method).toBe('post');
                    expect(data).toContain('<wfs:GetFeature');
                    expect(data).toContain('<wfs:Query typeName="osm:vector_tile"');
                    expect(data).toContain('<ogc:PropertyIsEqualTo><ogc:PropertyName>a</ogc:PropertyName><ogc:Literal>1</ogc:Literal></ogc:PropertyIsEqualTo>');
                    expect(data).toContain('<ogc:BBOX>');

                    return [200, SAMPLE_FEATURE_COLLECTION];
                });
                createWFSLayerTest({
                    type: 'wfs',
                    visibility: true,
                    url: 'SAMPLE_URL',
                    strategy: 'tile',
                    name: 'osm:vector_tile',
                    serverType,
                    layerFilter: {
                        filters: [{
                            format: 'cql',
                            body: 'a = 1'
                        }]
                    }
                }, done);
            });
            it('test security basic authentication', (done) => {
                mockAxios.onPost().reply(({
                    url,
                    method,
                    headers
                }) => {
                    expect(url.indexOf('SAMPLE_URL') >= 0).toBeTruthy();
                    expect(method).toBe('post');
                    expect(headers.Authorization).toEqual(`Basic ${btoa("test:test")}`);
                    return [200, SAMPLE_FEATURE_COLLECTION];
                });
                setCredentials("TEST_SOURCE", {username: "test", password: "test"});
                createWFSLayerTest({
                    type: 'wfs',
                    visibility: true,
                    url: 'SAMPLE_URL',
                    name: 'osm:vector_tile',
                    serverType,
                    security: {
                        type: 'basic',
                        sourceId: 'TEST_SOURCE'
                    }
                }, done, () => {
                    setCredentials("TEST_SOURCE", undefined);
                });
            });
            it('test security basic authentication with no credentials', (done) => {
                mockAxios.onPost().reply(({

                }) => {
                    done("should not be called"); // request should not be performed to avoid basic authentication popup
                    return [200, SAMPLE_FEATURE_COLLECTION];
                });
                setCredentials("TEST_SOURCE", undefined);
                createWFSLayerTest({
                    type: 'wfs',
                    visibility: true,
                    url: 'SAMPLE_URL',
                    name: 'osm:vector_tile',
                    serverType,
                    security: {
                        type: 'basic',
                        sourceId: 'TEST_SOURCE'
                    }
                }, done, () => {
                    setCredentials("TEST_SOURCE", undefined);
                }, false);
            });
        }));
    });
    it('should apply native ol min and max resolution on vector layer', () => {
        const minResolution = 1222; // ~ zoom 7 Web Mercator
        const maxResolution = 39135; // ~ zoom 2 Web Mercator
        const resolutions = getResolutions();
        const options = {
            crs: 'EPSG:4326',
            features: {
                'type': 'FeatureCollection',
                'crs': {
                    'type': 'name',
                    'properties': {
                        'name': 'EPSG:4326'
                    }
                },
                'features': [
                    {
                        'type': 'Feature',
                        'geometry': {
                            'type': 'Polygon',
                            'coordinates': [[
                                [13, 43],
                                [15, 43],
                                [15, 44],
                                [13, 44]
                            ]]
                        }
                    }
                ]
            }
        };
        let layer = ReactDOM.render(
            <OpenlayersLayer
                type="vector"
                options={{
                    ...options,
                    minResolution,
                    maxResolution
                }}
                map={map}
                resolutions={resolutions}
            />, document.getElementById("container"));

        expect(layer.layer).toBeTruthy();
        expect(layer.layer.getMinResolution()).toBe(minResolution);
        expect(layer.layer.getMaxResolution()).toBe(maxResolution);

        layer = ReactDOM.render(
            <OpenlayersLayer
                type="vector"
                options={options}
                map={map}
                resolutions={resolutions}
            />, document.getElementById("container"));

        expect(layer.layer.getMinResolution()).toBe(0);
        expect(layer.layer.getMaxResolution()).toBe(Infinity);
    });

    it('should apply native ol min and max resolution on osm layer', () => {
        const minResolution = 1222; // ~ zoom 7 Web Mercator
        const maxResolution = 39135; // ~ zoom 2 Web Mercator
        const resolutions = getResolutions();
        const options = {
            source: 'osm',
            title: 'Open Street Map',
            name: 'mapnik',
            group: 'background'
        };
        let layer = ReactDOM.render(
            <OpenlayersLayer
                type="osm"
                options={{
                    ...options,
                    minResolution,
                    maxResolution
                }}
                map={map}
                resolutions={resolutions}
            />, document.getElementById("container"));

        expect(layer.layer).toBeTruthy();
        expect(layer.layer.getMinResolution()).toBe(minResolution);
        expect(layer.layer.getMaxResolution()).toBe(maxResolution);

        layer = ReactDOM.render(
            <OpenlayersLayer
                type="osm"
                options={options}
                map={map}
                resolutions={resolutions}
            />, document.getElementById("container"));

        expect(layer.layer.getMinResolution()).toBe(0);
        expect(layer.layer.getMaxResolution()).toBe(Infinity);
    });

    it('should not apply native ol min and max resolution when disableResolutionLimits is set to true', () => {
        const minResolution = 1222; // ~ zoom 7 Web Mercator
        const maxResolution = 39135; // ~ zoom 2 Web Mercator
        const resolutions = getResolutions();
        const layer = ReactDOM.render(
            <OpenlayersLayer
                type="wms"
                options={{
                    type: 'wms',
                    visibility: true,
                    name: 'nurc:Arc_Sample',
                    group: 'Meteo',
                    format: 'image/png8',
                    url: 'http://localhost:8080/geoserver/wms',
                    minResolution,
                    maxResolution,
                    disableResolutionLimits: true
                }}
                map={map}
                resolutions={resolutions}
            />, document.getElementById("container"));

        expect(layer.layer).toBeTruthy();
        expect(layer.layer.getMinResolution()).toBe(0);
        expect(layer.layer.getMaxResolution()).toBe(Infinity);
    });
    it('should create am elevation layer from wms layer', () => {
        const options = {
            type: 'elevation',
            provider: 'wms',
            url: 'https://host-sample/geoserver/wms',
            name: 'workspace:layername',
            visibility: true
        };
        const cmp = ReactDOM.render(
            <OpenlayersLayer
                type={options.type}
                options={options}
                map={map}
            />, document.getElementById('container'));
        expect(cmp).toBeTruthy();
        expect(cmp.layer).toBeTruthy();
        expect(cmp.layer.get('getElevation')).toBeTruthy();
    });
    it('should return the elevation value at a map coordinate from the loaded tiles of the elevation layer', () => {
        const options = {
            id: 'elevation-layer',
            type: 'elevation',
            provider: 'wms',
            url: 'https://host-sample/geoserver/wms',
            name: 'workspace:layername',
            visibility: true
        };
        const cmp = ReactDOM.render(
            <OpenlayersLayer
                type={options.type}
                options={options}
                map={map}
            />, document.getElementById('container'));
        const layer = cmp.layer;
        const tileGrid = layer.getSource().getTileGrid();
        // the lookup coordinate is expressed in the map projection (EPSG:3857)
        const coordinate = [1252344, 5430086];
        const z = 12;
        const [, x, y] = tileGrid.getTileCoordForCoordAndZ(coordinate, z);
        // simulate a tile stored by the tileLoadFunction with a constant height of 1500 meters
        const tileSize = 256;
        const buffer = new ArrayBuffer(tileSize * tileSize * 2);
        const dataView = new DataView(buffer);
        for (let i = 0; i < tileSize * tileSize; i++) {
            dataView.setInt16(i * 2, 1500, false);
        }
        addElevationTile(buffer, [z, x, y], getElevationKey(x, y, z, options.id));
        layer.get('requestedZoomLevels').push(z);
        expect(layer.get('getElevation')(coordinate)).toBe(1500);
    });
    it('wms layer should refresh source when loadingError changes to Error', () => {
        var refreshCalled = false;
        const options = {
            "type": "wms",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            "url": "http://sample.server/geoserver/wms"
        };

        // create layer
        const layer = ReactDOM.render(
            <OpenlayersLayer type="wms"
                options={options} map={map} />, document.getElementById("container"));

        expect(layer).toBeTruthy();
        expect(map.getLayers().getLength()).toBe(1);

        const wmsSource = map.getLayers().item(0).getSource();
        const originalRefresh = wmsSource.refresh;

        // mock refresh method to set boolean to refreshCalled to trigger change
        wmsSource.refresh = function() {
            refreshCalled = true;
            originalRefresh.call(this);
        };

        // update layer with loadingError set to "Error"
        ReactDOM.render(
            <OpenlayersLayer type="wms"
                options={{...options, loadingError: "Error"}} map={map} />, document.getElementById("container"));

        // check that refresh was called
        expect(refreshCalled).toBe(true);

        // restore original method
        wmsSource.refresh = originalRefresh;
    });

    it('wms layer should not refresh source when loadingError remains Error', () => {
        var refreshCalled = false;
        const options = {
            "type": "wms",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            "url": "http://sample.server/geoserver/wms",
            "loadingError": "Error"
        };

        // create layer with loadingError already set to "Error"
        const layer = ReactDOM.render(
            <OpenlayersLayer type="wms"
                options={options} map={map} />, document.getElementById("container"));

        expect(layer).toBeTruthy();

        const wmsSource = map.getLayers().item(0).getSource();
        const originalRefresh = wmsSource.refresh;

        // mock refresh method to set boolean to refreshCalled to trigger change
        wmsSource.refresh = function() {
            refreshCalled = true;
            originalRefresh.call(this);
        };

        // update layer with loadingError still "Error"
        ReactDOM.render(
            <OpenlayersLayer type="wms"
                options={{...options, loadingError: "Error"}} map={map} />, document.getElementById("container"));

        // refresh should NOT be called because loadingError didn't change from non-Error to Error
        expect(refreshCalled).toBe(false);

        // restore original method
        wmsSource.refresh = originalRefresh;
    });

    it('wms layer should not refresh source when loadingError changes from Error to undefined', () => {
        var refreshCalled = false;
        const options = {
            "type": "wms",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            "url": "http://sample.server/geoserver/wms",
            "loadingError": "Error"
        };

        // create layer with loadingError set to "Error"
        const layer = ReactDOM.render(
            <OpenlayersLayer type="wms"
                options={options} map={map} />, document.getElementById("container"));

        expect(layer).toBeTruthy();

        const wmsSource = map.getLayers().item(0).getSource();
        const originalRefresh = wmsSource.refresh;

        // mock refresh method to set boolean to refreshCalled to trigger change
        wmsSource.refresh = function() {
            refreshCalled = true;
            originalRefresh.call(this);
        };

        // update layer with loadingError changing from "Error" to undefined
        ReactDOM.render(
            <OpenlayersLayer type="wms"
                options={{...options, loadingError: false}} map={map} />, document.getElementById("container"));

        // refresh should NOT be called
        expect(refreshCalled).toBe(false);

        // restore original method
        wmsSource.refresh = originalRefresh;
    });
    it('wms layer should stop auto-refreshing after repeated loadingError within the cooldown window', () => {
        var refreshCallCount = 0;
        const options = {
            "type": "wms",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            "url": "http://sample.server/geoserver/wms",
            "id": "wms-loading-error-refresh-cap-test"
        };

        // create layer
        ReactDOM.render(
            <OpenlayersLayer type="wms"
                options={options} map={map} />, document.getElementById("container"));

        const wmsSource = map.getLayers().item(0).getSource();
        const originalRefresh = wmsSource.refresh;
        wmsSource.refresh = function() {
            refreshCallCount++;
            originalRefresh.call(this);
        };

        // simulate the error state oscillating (fail, recover, fail, recover, ...) 5 times in a row,
        // as happens when the underlying tile failure is intermittent rather than a one-off config mistake
        for (let i = 0; i < 5; i++) {
            ReactDOM.render(
                <OpenlayersLayer type="wms"
                    options={{...options, loadingError: "Error"}} map={map} />, document.getElementById("container"));
            ReactDOM.render(
                <OpenlayersLayer type="wms"
                    options={{...options, loadingError: false}} map={map} />, document.getElementById("container"));
        }

        // refresh should be capped (MAX_LOADING_ERROR_REFRESH_ATTEMPTS = 3), not called once per oscillation (5)
        expect(refreshCallCount).toBe(3);

        // restore original method
        wmsSource.refresh = originalRefresh;
    });
    it('creates a arcgis layer (MapServer)', () => {
        const options = {
            type: 'arcgis',
            url: 'http://arcgis/MapServer/',
            name: '1',
            visibility: true
        };
        ReactDOM.render(
            <OpenlayersLayer type={options.type}
                options={options} map={map}/>, document.getElementById("container"));
        expect(map.getLayers().getLength()).toBe(1);
        expect(map.getLayers().item(0).getSource().urls[0]).toBe('http://arcgis/MapServer/');
        expect(map.getLayers().item(0).getSource().params_).toEqual({
            LAYERS: 'show:1'
        });
    });
    it('updates an arcgis MapServer layer with the new service name', () => {
        const options = {
            id: 'arcgis-name-change',
            type: 'arcgis',
            url: 'http://arcgis/MapServer/',
            name: '1',
            visibility: true,
            opacity: 0.7
        };
        const component = ReactDOM.render(
            <OpenlayersLayer type={options.type}
                options={options} map={map}/>, document.getElementById("container"));
        const originalLayer = component.layer;
        ReactDOM.render(
            <OpenlayersLayer type={options.type}
                options={{...options, name: '2'}} map={map}/>, document.getElementById("container"));
        expect(component.layer).toBe(originalLayer);
        expect(component.layer.getSource().getParams().LAYERS).toBe('show:2');
        expect(component.layer.getOpacity()).toBe(0.7);
    });
    it('reloads an arcgis feature layer with the new service name', (done) => {
        mockAxios.onGet().reply(({url}) => {
            const featureId = url.includes('/1/query') ? 2 : 1;
            return [200, {
                type: 'FeatureCollection',
                features: [{
                    type: 'Feature',
                    id: featureId,
                    geometry: {type: 'Point', coordinates: [featureId, featureId]},
                    properties: {OBJECTID: featureId}
                }]
            }];
        });
        const options = {
            id: 'arcgis-feature-name-change',
            type: 'arcgis-feature',
            url: '/arcgis/FeatureServer',
            name: '0',
            strategy: 'all',
            visibility: true,
            opacity: 0.6
        };
        const component = ReactDOM.render(
            <OpenlayersLayer type={options.type}
                options={options} map={map}/>, document.getElementById("container"));

        waitFor(() => expect(component.layer.getSource().getFeatures()[0].getId()).toBe(1))
            .then(() => {
                ReactDOM.render(
                    <OpenlayersLayer type={options.type}
                        options={{...options, name: '1'}} map={map}/>, document.getElementById("container"));
                return waitFor(() => expect(component.layer.getSource().getFeatures()[0].getId()).toBe(2));
            })
            .then(() => {
                expect(mockAxios.history.get.some(({url}) => url.includes('/1/query'))).toBe(true);
                expect(component.layer.getOpacity()).toBe(0.6);
                done();
            })
            .catch(done);
    });
    it('applies the attribute table filter to an arcgis feature layer', (done) => {
        mockAxios.onGet(/FeatureServer\/0$/).reply(200, {
            geometryType: 'esriGeometryPoint',
            objectIdField: 'OBJECTID',
            advancedQueryCapabilities: { supportsPagination: true },
            fields: [{ name: 'NAME', type: 'esriFieldTypeString' }]
        });
        mockAxios.onGet().reply(200, { type: 'FeatureCollection', features: [] });
        const options = {
            id: 'arcgis-feature-filter',
            type: 'arcgis-feature',
            url: '/arcgis-filter/FeatureServer',
            name: '0',
            strategy: 'all',
            visibility: true,
            filterObj: {
                groupFields: [{ id: 1, logic: 'AND', index: 0 }],
                filterFields: [{ attribute: 'NAME', operator: 'ilike', value: 'alpha', type: 'string', groupId: 1 }]
            }
        };
        ReactDOM.render(
            <OpenlayersLayer type={options.type}
                options={options} map={map}/>, document.getElementById("container"));
        waitFor(() => expect(mockAxios.history.get.some(({ url, params }) =>
            url.includes('/0/query') && `${params?.where}`.indexOf('UPPER(NAME) LIKE UPPER') !== -1
        )).toBe(true))
            .then(() => done())
            .catch(done);
    });
    it('reloads an arcgis feature layer when the synced filter changes', (done) => {
        mockAxios.onGet(/FeatureServer\/0$/).reply(200, {
            geometryType: 'esriGeometryPoint',
            objectIdField: 'OBJECTID',
            advancedQueryCapabilities: { supportsPagination: true },
            fields: [{ name: 'NAME', type: 'esriFieldTypeString' }]
        });
        mockAxios.onGet().reply(200, { type: 'FeatureCollection', features: [] });
        const filterOn = (value) => ({
            groupFields: [{ id: 1, logic: 'AND', index: 0 }],
            filterFields: [{ attribute: 'NAME', operator: 'ilike', value, type: 'string', groupId: 1 }]
        });
        const options = {
            id: 'arcgis-feature-filter-change',
            type: 'arcgis-feature',
            url: '/arcgis-filter-change/FeatureServer',
            name: '0',
            strategy: 'all',
            visibility: true,
            filterObj: filterOn('alpha')
        };
        const queriedWith = (value) => mockAxios.history.get
            .some(({ url, params }) => url.includes('/0/query') && `${params?.where}`.indexOf(value) !== -1);
        ReactDOM.render(
            <OpenlayersLayer type={options.type}
                options={options} map={map}/>, document.getElementById("container"));
        waitFor(() => expect(queriedWith('alpha')).toBe(true))
            .then(() => {
                ReactDOM.render(
                    <OpenlayersLayer type={options.type}
                        options={{ ...options, filterObj: filterOn('beta') }} map={map}/>, document.getElementById("container"));
                return waitFor(() => expect(queriedWith('beta')).toBe(true));
            })
            .then(() => done())
            .catch(done);
    });
    it('should call onLayerLoading and onLayerLoad on featuresloadstart/end events', () => {
        const options = {
            type: 'osm',
            visibility: true
        };
        let loadingCalled = false;
        let loadCalled = false;
        const layer = ReactDOM.render(
            <OpenlayersLayer type={options.type}
                options={options}
                onLayerLoading={() => { loadingCalled = true; }}
                onLayerLoad={() => { loadCalled = true; }}
                map={map}/>, document.getElementById("container"));
        expect(layer).toBeTruthy();
        const olLayer = map.getLayers().item(0);
        const source = olLayer.getSource();
        source.dispatchEvent('featuresloadstart');
        expect(loadingCalled).toBe(true);
        source.dispatchEvent('featuresloadend');
        expect(loadCalled).toBe(true);
    });
    it('should track concurrent featuresload events with counter', () => {
        const options = {
            type: 'osm',
            visibility: true
        };
        let loadingCount = 0;
        let loadCount = 0;
        const layer = ReactDOM.render(
            <OpenlayersLayer type={options.type}
                options={options}
                onLayerLoading={() => { loadingCount++; }}
                onLayerLoad={() => { loadCount++; }}
                map={map}/>, document.getElementById("container"));
        expect(layer).toBeTruthy();
        const olLayer = map.getLayers().item(0);
        const source = olLayer.getSource();
        source.dispatchEvent('featuresloadstart');
        source.dispatchEvent('featuresloadstart');
        expect(loadingCount).toBe(1);
        source.dispatchEvent('featuresloadend');
        expect(loadCount).toBe(0);
        source.dispatchEvent('featuresloadend');
        expect(loadCount).toBe(1);
    });

    it('does not track feature load events for vector layers', () => {
        const options = {
            id: 'vector-load-events',
            type: 'vector',
            features: [],
            visibility: false
        };
        let loadingCount = 0;
        let loadCount = 0;
        const layer = ReactDOM.render(
            <OpenlayersLayer type={options.type}
                options={options}
                onLayerLoading={() => { loadingCount++; }}
                onLayerLoad={() => { loadCount++; }}
                map={map}/>, document.getElementById("container"));
        const source = layer.layer.getSource();
        source.dispatchEvent('featuresloadstart');
        source.dispatchEvent('featuresloadend');
        source.dispatchEvent('featuresloadstart');
        source.dispatchEvent('featuresloaderror');
        expect(loadingCount).toBe(0);
        expect(loadCount).toBe(0);
    });

    describe('COG', () => {
        const cogOptions = {
            id: 'cog-layer',
            type: 'cog',
            title: 'COG layer',
            visibility: false,
            sources: [{
                url: 'data:image/tiff;base64,'
            }],
            sourceMetadata: {
                crs: 'EPSG:3857'
            }
        };

        it('does not create an OpenLayers layer while initially hidden', () => {
            const layer = ReactDOM.render(
                <OpenlayersLayer
                    type="cog"
                    options={cogOptions}
                    map={map}/>,
                document.getElementById("container")
            );

            expect(layer.layer).toBe(null);
            expect(map.getLayers().getLength()).toBe(0);
        });

        it('creates the OpenLayers layer when visibility changes from hidden to visible', () => {
            const layer = ReactDOM.render(
                <OpenlayersLayer
                    type="cog"
                    options={cogOptions}
                    map={map}/>,
                document.getElementById("container")
            );

            ReactDOM.render(
                <OpenlayersLayer
                    type="cog"
                    options={{...cogOptions, visibility: true}}
                    map={map}/>,
                document.getElementById("container")
            );

            expect(layer.layer).toBeTruthy();
            expect(layer.layer.getSource()).toBeTruthy();
            expect(map.getLayers().getLength()).toBe(1);
        });
    });

    describe('FlatGeobuf', () => {
        // The fixture's FGB header reports geometryType=3 (Polygon) and
        // covers central US (-106.2..-95.9, 34.6..42.0). The shared
        // `map` in the outer beforeEach is centered at [0, 0] in EPSG:3857
        // (Atlantic, doesn't intersect the fixture), so we set up a
        // dedicated map at an EPSG:4326 view over the data extent.
        const FGB_URL = 'base/web/client/test-resources/flatgeobuf/UScounties_subset.fgb';
        let fgbMap;
        beforeEach(() => {
            document.body.innerHTML = '<div id="fgb-map" style="width:200px;height:200px;"></div><div id="container"></div>';
            fgbMap = new Map({
                layers: [],
                target: 'fgb-map',
                view: new View({
                    projection: 'EPSG:4326',
                    center: [-101, 38],
                    zoom: 4
                })
            });
        });
        afterEach(() => {
            fgbMap.setTarget(null);
            document.body.innerHTML = '';
        });

        it('invalidates capped extents only on meaningful view refinement', () => {
            expect(isMeaningfulCappedExtentRefinement({
                extent: [0, 0, 100, 100],
                resolution: 10
            }, [0, 0, 100, 100], 10)).toBe(false);
            expect(isMeaningfulCappedExtentRefinement({
                extent: [0, 0, 100, 100],
                resolution: 10
            }, [1, 1, 99, 99], 10)).toBe(false);
            expect(isMeaningfulCappedExtentRefinement({
                extent: [0, 0, 100, 100],
                resolution: 10
            }, [25, 25, 75, 75], 10)).toBe(true);
            expect(isMeaningfulCappedExtentRefinement({
                extent: [0, 0, 100, 100],
                resolution: 10
            }, [25, 25, 75, 75], 4)).toBe(true);
            expect(isMeaningfulCappedExtentRefinement({
                extent: [0, 0, 100, 100],
                resolution: 10
            }, [50, 50, 150, 150], 4)).toBe(false);
        });

        it('keeps capped extents cached until the view is refined', () => {
            const source = new VectorSource();
            const removeLoadedExtent = expect.spyOn(source, 'removeLoadedExtent').andCallThrough();
            registerCappedLoadExtent(source, [0, 0, 100, 100], 10);

            expect(invalidateCappedLoadExtents(source, [0, 0, 100, 100], 10)).toBe(false);
            expect(removeLoadedExtent).toNotHaveBeenCalled();

            expect(invalidateCappedLoadExtents(source, [25, 25, 75, 75], 4)).toBe(true);
            expect(removeLoadedExtent).toHaveBeenCalled();
            expect(removeLoadedExtent.calls[0].arguments[0]).toEqual([0, 0, 100, 100]);
        });

        it('loads features from a real FGB and stores them in the source', (done) => {
            const options = {
                type: 'flatgeobuf',
                visibility: true,
                url: FGB_URL,
                name: 'us-counties',
                metadata: { geometryType: 3 }
            };
            let layer;
            const onAddFeature = (e) => {
                try {
                    expect(['Polygon', 'MultiPolygon']).toContain(e.feature.getGeometry().getType());
                } catch (err) {
                    layer.layer.getSource().un('addfeature', onAddFeature);
                    done(err);
                    return;
                }
                layer.layer.getSource().un('addfeature', onAddFeature);
                done();
            };
            layer = ReactDOM.render(<OpenlayersLayer
                type="flatgeobuf"
                options={options}
                map={fgbMap}/>, document.getElementById("container"));
            expect(layer.layer.getSource()).toBeTruthy();
            layer.layer.getSource().on('addfeature', onAddFeature);
        }).timeout(15000);

        it('limits features loaded from a real FGB when maxFeaturesInView is configured', (done) => {
            const options = {
                type: 'flatgeobuf',
                visibility: true,
                url: FGB_URL,
                name: 'us-counties',
                metadata: { geometryType: 3 },
                maxFeaturesInView: 1
            };
            const layer = ReactDOM.render(<OpenlayersLayer
                type="flatgeobuf"
                options={options}
                map={fgbMap}/>, document.getElementById("container"));
            const source = layer.layer.getSource();
            let finished = false;
            let onLoadEnd;
            let onLoadError;
            const finish = (err) => {
                if (finished) {
                    return;
                }
                finished = true;
                source.un('featuresloadend', onLoadEnd);
                source.un('featuresloaderror', onLoadError);
                done(err);
            };
            onLoadError = () => finish(new Error('featuresloaderror emitted: FGB loader must report success'));
            onLoadEnd = () => {
                setTimeout(() => {
                    try {
                        expect(source.getFeatures().length).toBe(1);
                    } catch (err) {
                        finish(err);
                        return;
                    }
                    finish();
                }, 250);
            };
            source.on('featuresloaderror', onLoadError);
            source.on('featuresloadend', onLoadEnd);
        }).timeout(15000);

        it('clears the source on CRS change instead of in-place transform', () => {
            // The OL plugin update handler must clear+refresh on CRS change
            // (not call geometry.transform), because dynamic projections are
            // registered async by initOLProjectionAdapter. Asserts that
            // changing crs empties the source synchronously.
            const baseOptions = {
                type: 'flatgeobuf',
                visibility: true,
                url: FGB_URL,
                name: 'us-counties',
                metadata: { geometryType: 3 },
                crs: 'EPSG:4326'
            };
            const layer = ReactDOM.render(<OpenlayersLayer
                type="flatgeobuf"
                options={baseOptions}
                map={fgbMap}/>, document.getElementById("container"));
            // Inject a feature so we can observe clear()
            const Feature = require('ol/Feature').default;
            const Point = require('ol/geom/Point').default;
            layer.layer.getSource().addFeature(new Feature({ geometry: new Point([0, 0]) }));
            expect(layer.layer.getSource().getFeatures().length).toBe(1);
            // Re-render with a new CRS to trigger update
            ReactDOM.render(<OpenlayersLayer
                type="flatgeobuf"
                options={{ ...baseOptions, crs: 'EPSG:3857' }}
                map={fgbMap}/>, document.getElementById("container"));
            expect(layer.layer.getSource().getFeatures().length).toBe(0);
        });
    });
});

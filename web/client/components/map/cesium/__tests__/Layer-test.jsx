/**
 * Copyright 2015, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */
import React from 'react';
import ReactDOM from 'react-dom';
import CesiumLayer from '../Layer';
import expect from 'expect';
import * as Cesium from 'cesium';
import { waitFor } from '@testing-library/react';

import Layers from '../../../../utils/cesium/Layers';
import '../plugins/OSMLayer';
import '../plugins/TileProviderLayer';
import '../plugins/WMSLayer';
import '../plugins/WMTSLayer';
import '../plugins/GraticuleLayer';
import '../plugins/OverlayLayer';
import '../plugins/MarkerLayer';
import '../plugins/ThreeDTilesLayer';
import '../plugins/VectorLayer';
import '../plugins/WFSLayer';
import '../plugins/TerrainLayer';
import '../plugins/ElevationLayer';
import '../plugins/ArcGISLayer';
import '../plugins/ArcGISFeatureLayer';
import '../plugins/ModelLayer';

import {setStore} from '../../../../utils/SecurityUtils';
import ConfigUtils from '../../../../utils/ConfigUtils';
import MockAdapter from 'axios-mock-adapter';
import axios from '../../../../libs/ajax';
import { setProxyCacheByUrl } from '../../../../utils/ProxyUtils';
import { isMeaningfulCappedRectRefinement } from '../../../../utils/FlatGeobufLayerUtils';

const tilesetMock = {
    "asset": {
        "version": "1.0"
    },
    "geometricError": 100,
    "root": {
        "boundingVolume": {
            "region": [
                -1.3197004795898053,
                0.6988582109,
                -1.3196595204101946,
                0.6988897891,
                0,
                20
            ]
        },
        "geometricError": 10,
        "refine": "REPLACE",
        "content": {
            "uri": "file.i3dm"
        },
        "children": [
            {
                "boundingVolume": {
                    "region": [
                        -1.3197004795898053,
                        0.6988582109,
                        -1.3196595204101946,
                        0.6988897891,
                        0,
                        20
                    ]
                },
                "geometricError": 0,
                "content": {
                    "uri": "tree.i3dm"
                }
            }
        ]
    },
    "properties": {
        "Height": {
            "minimum": 20,
            "maximum": 20
        }
    }
};

describe('Cesium layer', () => {
    let map;
    let mockAxios;
    let originalFromUrl;
    beforeEach((done) => {
        mockAxios = new MockAdapter(axios);
        document.body.innerHTML = '<div id="map"></div><div id="container"></div><div id="container2"></div>';
        map = new Cesium.Viewer("map");
        map.imageryLayers.removeAll();
        originalFromUrl = Cesium.Cesium3DTileset.fromUrl;
        setTimeout(done);
    });

    afterEach((done) => {
        mockAxios.restore();
        /* eslint-disable */
        try {
            ReactDOM.unmountComponentAtNode(document.getElementById("map"));
            ReactDOM.unmountComponentAtNode(document.getElementById("container"));
            ReactDOM.unmountComponentAtNode(document.getElementById("container2"));
        } catch(e) {}
        /* eslint-enable */
        document.body.innerHTML = '';
        Cesium.Cesium3DTileset.fromUrl = originalFromUrl;
        setTimeout(done);
    });
    it('missing layer', () => {
        var source = {
            "P_TYPE": "wrong ptype key"
        };
        // create layers
        var layer = ReactDOM.render(
            <CesiumLayer source={source}
                map={map}/>, document.getElementById("container"));

        expect(layer).toExist();
        expect(map.imageryLayers.length).toBe(0);
    });

    it('creates a unknown source layer', () => {
        var options = {
            "name": "FAKE"
        };
        var source = {
            "ptype": "FAKE",
            "url": "http://gs-stable.geosolutionsgroup.com/geoserver/wms"
        };
        // create layers
        var layer = ReactDOM.render(
            <CesiumLayer source={source}
                options={options} map={map}/>, document.getElementById("container"));

        expect(layer).toExist();
        expect(map.imageryLayers.length).toBe(0);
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
            <CesiumLayer source={source}
                options={options} map={map}/>, document.getElementById("container"));

        expect(layer).toExist();
        expect(map.imageryLayers.length).toBe(0);
    });

    it('creates a osm layer for cesium map', () => {
        var options = {
            visibility: true
        };
        // create layers
        var layer = ReactDOM.render(
            <CesiumLayer type="osm"
                options={options} map={map} onImageryLayersTreeUpdate={() => {}}/>, document.getElementById("container"));

        expect(layer).toExist();
        expect(map.imageryLayers.length).toBe(1);
    });

    it('creates a osm layer for cesium map', () => {
        var options = {
            "source": "osm",
            "title": "Open Street Map",
            "name": "mapnik",
            "group": "background",
            "visibility": true
        };
        // create layer
        var layer = ReactDOM.render(
            <CesiumLayer type="osm"
                options={options} map={map} onImageryLayersTreeUpdate={() => {}}/>, document.getElementById("container"));

        expect(layer).toExist();
        expect(map.imageryLayers.length).toBe(1);
    });
    it('creates a tileProvider osm layer for cesium map', () => {
        var options = {
            "group": "background",
            "source": "nasagibs",
            "name": "Night2012",
            "provider": "NASAGIBS.ViirsEarthAtNight2012",
            "title": "NASAGIBS Night 2012",
            "type": "tileprovider",
            "visibility": false,
            "singleTile": false,
            "id": "Night2012__3",
            "zIndex": 3
        };
        // create layers
        var layer = ReactDOM.render(
            <CesiumLayer type="tileprovider"
                options={options} map={map}/>, document.getElementById("container"));
        expect(layer).toExist();
    });

    it('creates a wms layer for Cesium map', (done) => {
        var options = {
            "type": "wms",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            "url": "/geoserver/wms"
        };
        // create layers
        var layer = ReactDOM.render(
            <CesiumLayer type="wms"
                options={options} map={map}/>, document.getElementById("container"));

        expect(layer).toExist();

        waitFor(() => {
            return expect(map.imageryLayers.length).toBe(1);
        }).then(() => {
            expect(map.imageryLayers._layers[0]._imageryProvider._resource._url).toBe('{s}');
            expect(map.imageryLayers._layers[0]._imageryProvider._tileProvider._subdomains.length).toBe(1);
            expect(map.imageryLayers._layers[0]._imageryProvider.proxy.proxy).toBeFalsy();
            done();
        }).catch(done);

    });
    it('recreates a wms layer only when the service name changes', (done) => {
        const options = {
            id: 'wms-name-change',
            type: 'wms',
            visibility: true,
            name: 'workspace:old_name',
            title: 'Original title',
            opacity: 0.7,
            format: 'image/png',
            url: '/geoserver/wms'
        };
        const component = ReactDOM.render(
            <CesiumLayer type="wms"
                options={options}
                map={map}
                onImageryLayersTreeUpdate={() => {}}/>, document.getElementById("container"));

        waitFor(() => expect(map.imageryLayers.length).toBe(1))
            .then(() => {
                const originalLayer = component.layer;
                ReactDOM.render(
                    <CesiumLayer type="wms"
                        options={{...options, title: 'Updated title'}}
                        map={map}
                        onImageryLayersTreeUpdate={() => {}}/>, document.getElementById("container"));
                expect(component.layer).toBe(originalLayer);

                ReactDOM.render(
                    <CesiumLayer type="wms"
                        options={{...options, title: 'Updated title', name: 'workspace:new_name'}}
                        map={map}
                        onImageryLayersTreeUpdate={() => {}}/>, document.getElementById("container"));
                expect(component.layer).toNotBe(originalLayer);
                expect(component.layer.layers).toBe('workspace:new_name');
                expect(component.layer._tileProvider._resource._queryParameters.layers).toBe('workspace:new_name');
                return waitFor(() => {
                    expect(map.imageryLayers.length).toBe(1);
                    expect(map.imageryLayers._layers[0].alpha).toBe(0.7);
                });
            })
            .then(() => done())
            .catch(done);
    });

    it('test wms vector formats must change to default image format (image/png)', () => {
        const options = {
            "type": 'wms',
            "visibility": true,
            "name": 'osm:vector_tile',
            "group": 'Vector',
            "url": "http://gs-stable.geosolutionsgroup.com/geoserver/wms"
        };

        let layer = ReactDOM.render(<CesiumLayer
            type="wms"
            options={{
                ...options,
                format: 'application/json;type=geojson'
            }}
            map={map} />, document.getElementById("container"));

        expect(layer).toExist();
        expect(layer.layer._tileProvider._resource._queryParameters.format).toBe('image/png');

        layer = ReactDOM.render(<CesiumLayer
            type="wms"
            options={{
                ...options,
                format: 'application/vnd.mapbox-vector-tile'
            }}
            map={map} />, document.getElementById("container"));

        expect(layer).toExist();
        expect(layer.layer._tileProvider._resource._queryParameters.format).toBe('image/png');

        layer = ReactDOM.render(<CesiumLayer
            type="wms"
            options={{
                ...options,
                format: 'application/json;type=topojson'
            }}
            map={map} />, document.getElementById("container"));

        expect(layer).toExist();
        expect(layer.layer._tileProvider._resource._queryParameters.format).toBe('image/png');

        // check if it switches to jpeg
        layer = ReactDOM.render(<CesiumLayer
            type="wms"
            options={{
                ...options,
                format: 'image/jpeg'
            }}
            map={map} />, document.getElementById("container"));

        expect(layer).toExist();
        expect(layer.layer._tileProvider._resource._queryParameters.format).toBe('image/jpeg');
    });

    it('wms layer with credits', (done) => {
        var options = {
            "type": "wms",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            "url": "/geoserver/wms",
            credits: {
                imageUrl: "test.png",
                title: "test"
            }
        };
        // create layers
        var layer = ReactDOM.render(
            <CesiumLayer type="wms"
                options={options} map={map}/>, document.getElementById("container"));

        expect(layer).toExist();

        waitFor(() => {
            return expect(map.imageryLayers.length).toBe(1);
        }).then(() => {
            expect(map.imageryLayers._layers[0].imageryProvider.credit).toExist();
            done();
        }).catch(done);
    });
    it('creates a wms layer with caching for Cesium map', (done) => {
        var options = {
            "type": "wms",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            "tiled": true,
            "url": "/geoserver/wms"
        };
        // create layers
        var layer = ReactDOM.render(
            <CesiumLayer type="wms"
                options={options} map={map}/>, document.getElementById("container"));

        expect(layer).toExist();

        waitFor(() => {
            return expect(map.imageryLayers.length).toBe(1);
        }).then(() => {
            expect(map.imageryLayers._layers[0]._imageryProvider._resource._url).toBe('{s}');
            expect(map.imageryLayers._layers[0]._imageryProvider._tileProvider._subdomains.length).toBe(1);
            expect(map.imageryLayers._layers[0]._imageryProvider.proxy.proxy).toBeFalsy();
            expect(map.imageryLayers._layers[0]._imageryProvider._tileProvider._resource._queryParameters.tiled).toBe(true);
            done();
        }).catch(done);

    });
    it('check wms layer proxy skip for relative urls', (done) => {
        var options = {
            "type": "wms",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            "url": "/geoserver/wms"
        };
        // create layers
        var layer = ReactDOM.render(
            <CesiumLayer type="wms"
                options={options} map={map}/>, document.getElementById("container"));

        expect(layer).toExist();

        waitFor(() => {
            return expect(map.imageryLayers.length).toBe(1);
        }).then(() => {
            expect(map.imageryLayers._layers[0]._imageryProvider._resource._url).toBe('{s}');
            expect(map.imageryLayers._layers[0]._imageryProvider._tileProvider._subdomains.length).toBe(1);
            expect(map.imageryLayers._layers[0]._imageryProvider.proxy.proxy).toNotExist();
            done();
        }).catch(done);
    });

    it('creates a wmts layer for Cesium map', (done) => {
        var options = {
            "type": "wmts",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            "tileMatrixSet": "EPSG:900913",
            "matrixIds": {
                "EPSG:4326": [{
                    ranges: {
                        cols: {max: 0, min: 0},
                        rows: {max: 0, min: 0}
                    }
                }]
            },
            "url": "/geoserver/gwc/service/wmts"
        };
        // create layers
        var layer = ReactDOM.render(
            <CesiumLayer type="wmts"
                options={options} map={map}/>, document.getElementById("container"));

        expect(layer).toExist();

        waitFor(() => {
            return expect(map.imageryLayers.length).toBe(1);
        }).then(() => {
            expect(map.imageryLayers._layers[0]._imageryProvider._resource._url).toExist();
            expect(map.imageryLayers._layers[0]._imageryProvider.proxy.proxy).toBeFalsy();
            done();
        }).catch(done);
    });
    it('custom name tile set', (done) => {
        var options = {
            "type": "wmts",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            "tileMatrixSet": "test_tile_set",
            "matrixIds": {
                "test_tile_set": [{
                    "identifier": "0",
                    ranges: {
                        cols: {max: 0, min: 0},
                        rows: {max: 0, min: 0}
                    }
                }]
            },
            "url": "http://sample.server/geoserver/gwc/service/wmts"
        };
        // create layers
        var layer = ReactDOM.render(
            <CesiumLayer type="wmts"
                options={options} map={map}/>, document.getElementById("container"));


        expect(layer).toExist();
        // count layers
        waitFor(() => {
            return expect(map.imageryLayers.length).toBe(1);
        }).then(() => {
            expect(map.imageryLayers._layers[0]._imageryProvider._tileMatrixLabels).toExist();
            expect(map.imageryLayers._layers[0]._imageryProvider._tileMatrixLabels[0]).toBe("0");
            done();
        }).catch(done);
    });
    it('check a wmts layer skips proxy config', (done) => {
        var options = {
            "type": "wmts",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            "tileMatrixSet": "EPSG:900913",
            "matrixIds": {
                "EPSG:4326": [{
                    ranges: {
                        cols: {max: 0, min: 0},
                        rows: {max: 0, min: 0}
                    }
                }]
            },
            "url": "/geoserver/gwc/service/wmts"
        };
        // create layers
        var layer = ReactDOM.render(
            <CesiumLayer type="wmts"
                options={options} map={map}/>, document.getElementById("container"));
        expect(layer).toExist();

        waitFor(() => {
            return expect(map.imageryLayers.length).toBe(1);
        }).then(() => {
            expect(map.imageryLayers._layers[0]._imageryProvider._resource._url).toExist();
            expect(map.imageryLayers._layers[0]._imageryProvider.proxy.proxy).toBeFalsy();
            done();
        }).catch(done);
    });

    it('creates a wmts layer with custom credits for Cesium map', (done) => {
        var options = {
            "type": "wmts",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            "tileMatrixSet": "EPSG:900913",
            "matrixIds": {
                "EPSG:4326": [{
                    ranges: {
                        cols: {max: 0, min: 0},
                        rows: {max: 0, min: 0}
                    }
                }]
            },
            "url": "http://sample.server/geoserver/gwc/service/wmts",
            "credits": {
                "title": "<p>This is some custom</p><b>ATTRIBUTION</b>"
            }
        };
        // create layers
        var layer = ReactDOM.render(
            <CesiumLayer type="wmts"
                options={options} map={map}/>, document.getElementById("container"));


        expect(layer).toExist();
        // count layers
        waitFor(() => {
            return expect(map.imageryLayers.length).toBe(1);
        }).then(() => {
            expect(map.imageryLayers._layers[0].imageryProvider.credit).toExist();
            done();
        }).catch(done);
    });

    it('creates a wms layer with single tile for CesiumLayer map', (done) => {
        var options = {
            "type": "wms",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            "url": "http://gs-stable.geosolutionsgroup.com/geoserver/wms",
            "singleTile": true
        };
        // create layers
        var layer = ReactDOM.render(
            <CesiumLayer type="wms"
                options={options} map={map}/>, document.getElementById("container"));

        expect(layer).toExist();

        waitFor(() => {
            return expect(map.imageryLayers.length).toBe(1);
        }).then(() => {
            expect(map.imageryLayers._layers[0]._imageryProvider._resource._url).toBe("http://gs-stable.geosolutionsgroup.com/geoserver/wms");
            expect(map.imageryLayers._layers[0]._imageryProvider._resource._queryParameters.service).toBe("WMS");
            done();
        }).catch(done);
    });

    it('creates a wms layer with multiple urls for CesiumLayer map', (done) => {
        var options = {
            "type": "wms",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            "url": ["http://gs-stable.geosolutionsgroup.com/geoserver/wms", "http://gs-stable.geosolutionsgroup.com/geoserver/wms"]
        };
        // create layers
        var layer = ReactDOM.render(
            <CesiumLayer type="wms"
                options={options} map={map}/>, document.getElementById("container"));

        expect(layer).toExist();
        waitFor(() => {
            return expect(map.imageryLayers.length).toBe(1);
        }).then(() => {
            expect(map.imageryLayers._layers[0]._imageryProvider._resource._url).toBe('{s}');
            expect(map.imageryLayers._layers[0]._imageryProvider._tileProvider._subdomains.length).toBe(2);
            done();
        }).catch(done);
    });

    it('switch osm layer visibility', () => {
        // create layers
        var layer = ReactDOM.render(
            <CesiumLayer type="osm"
                options={{}} position={0} map={map} onImageryLayersTreeUpdate={() => {}}/>, document.getElementById("container"));

        expect(layer).toExist();
        expect(map.imageryLayers.length).toBe(0);
        // not visibile layers are removed from the leaflet maps
        layer = ReactDOM.render(
            <CesiumLayer type="osm"
                options={{visibility: false}} position={0} map={map} onImageryLayersTreeUpdate={() => {}}/>, document.getElementById("container"));
        expect(map.imageryLayers.length).toBe(0);
        layer = ReactDOM.render(
            <CesiumLayer type="osm"
                options={{visibility: true}} position={0} map={map} onImageryLayersTreeUpdate={() => {}}/>, document.getElementById("container"));
        expect(map.imageryLayers.length).toBe(1);
    });

    it('changes wms layer opacity', (done) => {
        var options = {
            "type": "wms",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            "opacity": 1.0,
            "url": "http://gs-stable.geosolutionsgroup.com/geoserver/wms"
        };
        // create layers
        var layer = ReactDOM.render(
            <CesiumLayer type="wms"
                options={options} position={0} map={map} onImageryLayersTreeUpdate={() => {}}/>, document.getElementById("container"));

        expect(layer).toExist();

        waitFor(() => {
            return expect(map.imageryLayers.length).toBe(1);
        }).then(() => {
            expect(layer.provider.alpha).toBe(1.0);
            layer = ReactDOM.render(
                <CesiumLayer type="wms"
                    options={Object.assign({}, options, {opacity: 0.5})} position={0} map={map}/>, document.getElementById("container"));
            expect(layer.provider.alpha).toBe(0.5);
            done();
        }).catch(done);

    });

    it('recreates a wms layer when its URL changes', (done) => {
        const options = {
            type: 'wms',
            visibility: true,
            name: 'nurc:Arc_Sample',
            format: 'image/png',
            url: 'http://sample.server/geoserver/old-wms'
        };
        let component = ReactDOM.render(
            <CesiumLayer type="wms" options={options} position={0} map={map} onImageryLayersTreeUpdate={() => {}}/>, document.getElementById("container"));
        const oldLayer = component.layer;
        component = ReactDOM.render(
            <CesiumLayer type="wms" options={{...options, url: 'http://sample.server/geoserver/new-wms'}} position={0} map={map} onImageryLayersTreeUpdate={() => {}}/>, document.getElementById("container"));
        waitFor(() => {
            expect(component.layer).toNotBe(oldLayer);
            expect(component.layer._tileProvider._subdomains[0]).toBe('http://sample.server/geoserver/new-wms');
        }).then(() => done()).catch(done);
    });

    it('respects layer ordering 1', (done) => {
        const options1 = {
            "type": "wms",
            "visibility": true,
            "name": "nurc:Arc_Sample1",
            "group": "Meteo",
            "format": "image/png",
            "opacity": 1.0,
            "url": "http://gs-stable.geosolutionsgroup.com/geoserver/wms"
        };
        const options2 = {
            "type": "wms",
            "visibility": true,
            "name": "nurc:Arc_Sample2",
            "group": "Meteo",
            "format": "image/png",
            "opacity": 1.0,
            "url": "/geoserver/wms"
        };
        const layer1 = ReactDOM.render(
            <CesiumLayer type="wms"
                options={options1} map={map} position={2} onImageryLayersTreeUpdate={() => {}}/>
            , document.getElementById("container"));

        const layer2 = ReactDOM.render(
            <CesiumLayer type="wms"
                options={options2} map={map} position={1} onImageryLayersTreeUpdate={() => {}}/>
            , document.getElementById("container2"));

        waitFor(() => {
            return expect(map.imageryLayers.length).toBe(2);
        }).then(() => {
            expect(map.imageryLayers.get(0)).toBe(layer2.provider);
            expect(map.imageryLayers.get(1)).toBe(layer1.provider);
            done();
        }).catch(done);
    });

    it('creates a graticule layer for cesium map', () => {
        var options = {
            "visibility": true
        };
        // create layers
        var layer = ReactDOM.render(
            <CesiumLayer type="graticule"
                options={options} map={map} onImageryLayersTreeUpdate={() => {}}/>, document.getElementById("container"));


        expect(layer).toExist();
        expect(map.imageryLayers.length).toBe(1);
    });

    it('creates an overlay layer for cesium map', () => {
        let container = document.createElement('div');
        container.id = 'ovcontainer';
        document.body.appendChild(container);

        let element = document.createElement('div');
        element.id = 'overlay-1';
        document.body.appendChild(element);

        let options = {
            id: 'overlay-1',
            position: { x: 13, y: 43 },
            visibility: true
        };
        // create layers
        let layer = ReactDOM.render(
            <CesiumLayer type="overlay"
                options={options} map={map}/>, document.getElementById('ovcontainer'));

        expect(layer).toExist();
        expect(map.scene.primitives._primitives.filter(p => p._visible).length).toBe(1);
    });

    it('creates an overlay layer for cesium map with close support', () => {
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
            position: { x: 13, y: 43 },
            onClose: () => {
                closed = true;
            },
            visibility: true
        };
        // create layers
        let layer = ReactDOM.render(
            <CesiumLayer type="overlay"
                options={options} map={map}/>, document.getElementById('ovcontainer'));
        expect(layer).toExist();
        const content = map.scene.primitives.get(0)._content;
        expect(content).toExist();
        const close = content.getElementsByClassName('close')[0];
        close.click();
        expect(closed).toBe(true);
    });

    it('creates and overlay layer for cesium map with no data-reactid attributes', () => {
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
            position: { x: 13, y: 43 },
            visibility: true
        };
        // create layers
        let layer = ReactDOM.render(
            <CesiumLayer type="overlay"
                options={options} map={map}/>, document.getElementById('ovcontainer'));

        expect(layer).toExist();
        const content = map.scene.primitives.get(0)._content;
        expect(content).toExist();
        const close = content.getElementsByClassName('close')[0];
        expect(close.getAttribute('data-reactid')).toNotExist();
    });

    it('creates a marker layer for cesium map', () => {
        let options = {
            point: { lng: 13, lat: 43 },
            visibility: true
        };
        // create layers
        let layer = ReactDOM.render(
            <CesiumLayer type="marker"
                options={options} map={map}/>, document.getElementById('container'));
        expect(layer).toExist();
        expect(map.entities._entities.length).toBe(1);
    });

    it('respects layer ordering 2', (done) => {
        var options = {
            "type": "wms",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            "opacity": 1.0,
            "url": "/geoserver/wms"
        };
        // create layers
        var layer = ReactDOM.render(
            <CesiumLayer type="wms" position={10}
                options={options} map={map}/>, document.getElementById("container"));

        expect(layer).toExist();

        waitFor(() => {
            return expect(map.imageryLayers.length).toBe(1);
        }).then(() => {
            const position = map.imageryLayers.get(0)._position;
            expect(position).toBe(10);
            done();
        }).catch(done);
    });
    it("test wms security token as bearer header", () => {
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
        let layer = ReactDOM.render(<CesiumLayer
            type="wms"
            options={options}
            map={map}
            securityToken="########-####-####-####-###########"/>, document.getElementById("container"));
        expect(layer).toExist();
        // expect(map.imageryLayers.length).toBe(1);
        expect(layer.layer._tileProvider._url).toNotExist();
        expect(layer.layer._tileProvider._resource.headers.Authorization).toBe("Bearer ########-####-####-####-###########");
        expect(layer.layer._tileProvider._tileDiscardPolicy).toExist();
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
        let layer = ReactDOM.render(<CesiumLayer
            type="wms"
            options={options}
            map={map}
            securityToken="########-####-####-####-###########"/>, document.getElementById("container"));

        expect(layer).toExist();
        // expect(map.imageryLayers.length).toBe(1);
        expect(layer.layer._tileProvider._resource._queryParameters["ms2-authkey"]).toBe("########-####-####-####-###########");

        layer = ReactDOM.render(<CesiumLayer
            type="wms"
            options={options}
            map={map}
            securityToken=""/>, document.getElementById("container"));

        expect(layer.layer._tileProvider._resource._queryParameters["ms2-authkey"]).toNotExist();

        layer = ReactDOM.render(<CesiumLayer
            type="wms"
            options={options}
            map={map}
            securityToken="########-####-$$$$-####-###########"/>, document.getElementById("container"));

        expect(layer.layer._tileProvider._resource._queryParameters["ms2-authkey"]).toBe("########-####-$$$$-####-###########");

    });
    it("test wms tileDiscardPolicy none option", () => {
        const options = {
            type: "wms",
            visibility: true,
            name: "nurc:Arc_Sample",
            group: "Meteo",
            format: "image/png",
            opacity: 1.0,
            tileDiscardPolicy: "none",
            url: "http://sample.server/geoserver/wms"
        };
        ConfigUtils.setConfigProp('useAuthenticationRules', true);
        ConfigUtils.setConfigProp('authenticationRules', [
            {
                urlPattern: '.*geostore.*',
                method: 'bearer'
            }
        ]);

        let layer = ReactDOM.render(<CesiumLayer
            type="wms"
            options={options}
            map={map}/>, document.getElementById("container"));
        expect(layer).toExist();
        // expect(map.imageryLayers.length).toBe(1);
        expect(layer.layer._tileProvider._resource._url).toExist();
        expect(layer.layer._tileProvider._tileDiscardPolicy).toNotExist();
    });
    it("test wms custom tileDiscardPolicy option", () => {
        const options = {
            type: "wms",
            visibility: true,
            name: "nurc:Arc_Sample",
            group: "Meteo",
            format: "image/png",
            opacity: 1.0,
            tileDiscardPolicy: {
                isReady: () => true,
                shouldDiscardImage: () => false
            },
            url: "http://sample.server/geoserver/wms"
        };
        ConfigUtils.setConfigProp('useAuthenticationRules', true);
        ConfigUtils.setConfigProp('authenticationRules', [
            {
                urlPattern: '.*geostore.*',
                method: 'bearer'
            }
        ]);

        let layer = ReactDOM.render(<CesiumLayer
            type="wms"
            options={options}
            map={map}/>, document.getElementById("container"));
        expect(layer).toExist();
        // expect(map.imageryLayers.length).toBe(1);
        expect(layer.layer._tileProvider._resource._url).toExist();
        expect(layer.layer._tileProvider._tileDiscardPolicy).toExist();
    });
    it('test wmts security token', () => {
        const options = {
            "type": "wmts",
            "visibility": true,
            "name": "nurc:Arc_Sample",
            "group": "Meteo",
            "format": "image/png",
            "tileMatrixSet": "EPSG:900913",
            "matrixIds": {
                "EPSG:4326": [{
                    ranges: {
                        cols: {max: 0, min: 0},
                        rows: {max: 0, min: 0}
                    }
                }]
            },
            "url": "/geoserver/gwc/service/wmts"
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
        let layer = ReactDOM.render(<CesiumLayer
            type="wmts"
            options={options}
            map={map}
            securityToken="########-####-####-####-###########"/>, document.getElementById("container"));

        expect(layer).toExist();
        expect(layer.layer._resource._queryParameters["ms2-authkey"]).toBe("########-####-####-####-###########");

        layer = ReactDOM.render(<CesiumLayer
            type="wmts"
            options={options}
            map={map}
            securityToken=""/>, document.getElementById("container"));

        expect(layer.layer._resource._queryParameters["ms2-authkey"]).toNotExist();

        layer = ReactDOM.render(<CesiumLayer
            type="wmts"
            options={options}
            map={map}
            securityToken="########-####-$$$$-####-###########"/>, document.getElementById("container"));

        expect(layer.layer._resource._queryParameters["ms2-authkey"]).toBe("########-####-$$$$-####-###########");

    });
    it('test cql_filter param to be passed to the layer', () => {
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

        let layer = ReactDOM.render(<CesiumLayer
            type="wms"
            options={options}
            map={map}
        />, document.getElementById("container"));

        expect(layer).toExist();
        expect(layer.layer._tileProvider._resource._queryParameters.cql_filter).toBe("prop = 'value'");
    });
    it('test filterObj paramto be transformed into cql_filter', () => {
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

        let layer = ReactDOM.render(<CesiumLayer
            type="wms"
            options={options}
            map={map}
        />, document.getElementById("container"));

        expect(layer).toExist();
        expect(layer.layer._tileProvider._resource._queryParameters.cql_filter).toBe("(\"prop2\" = 'value2')");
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

        let layer = ReactDOM.render(<CesiumLayer
            type="wms"
            options={options}
            map={map}
        />, document.getElementById("container"));

        expect(layer).toExist();
        expect(layer.layer._tileProvider._resource._queryParameters.cql_filter).toBe("((\"prop2\" = 'value2')) AND (prop = 'value')");
    });


    it('test wmts vector formats must change to default image format (image/png)', () => {
        const options = {
            type: 'wmts',
            visibility: true,
            name: 'osm:vector_tile',
            group: 'Vector',
            tileMatrixSet: 'EPSG:900913',
            matrixIds: {
                'EPSG:4326': [{
                    ranges: {
                        cols: {max: 0, min: 0},
                        rows: {max: 0, min: 0}
                    }
                }]
            },
            url: 'http://sample.server/geoserver/gwc/service/wmts'
        };

        const GeoJSON = 'application/json;type=geojson';
        let layer = ReactDOM.render(<CesiumLayer
            type="wmts"
            options={{
                ...options,
                format: GeoJSON
            }}
            map={map}/>, document.getElementById("container"));

        expect(layer).toExist();
        expect(layer.layer._format).toBe('image/png');

        const MVT = 'application/vnd.mapbox-vector-tile';
        layer = ReactDOM.render(<CesiumLayer
            type="wmts"
            options={{
                ...options,
                format: MVT
            }}
            map={map}/>, document.getElementById("container"));

        expect(layer).toExist();
        expect(layer.layer._format).toBe('image/png');

        const TopoJSON = 'application/json;type=topojson';
        layer = ReactDOM.render(<CesiumLayer
            type="wmts"
            options={{
                ...options,
                format: TopoJSON
            }}
            map={map}/>, document.getElementById("container"));

        expect(layer).toExist();
        expect(layer.layer._format).toBe('image/png');

        // check if it switches to jpeg
        const JPEG = 'image/jpeg';
        layer = ReactDOM.render(<CesiumLayer
            type="wmts"
            options={{
                ...options,
                format: JPEG
            }}
            map={map}/>, document.getElementById("container"));

        expect(layer).toExist();
        expect(layer.layer._format).toBe(JPEG);
    });

    it('should remove layer if zoom resolution is less than minResolution', () => {
        const minResolution = 1222; // ~ zoom 7 Web Mercator
        // create layers
        let layer = ReactDOM.render(
            <CesiumLayer
                type="osm"
                options={{
                    visibility: true,
                    minResolution
                }}
                position={0}
                map={map}
                zoom={0}
                onImageryLayersTreeUpdate={() => {}}
            />, document.getElementById("container"));

        expect(layer).toBeTruthy();
        expect(map.imageryLayers.length).toBe(1);

        layer = ReactDOM.render(
            <CesiumLayer
                type="osm"
                options={{
                    visibility: true,
                    minResolution
                }}
                position={0}
                map={map}
                zoom={11}
                onImageryLayersTreeUpdate={() => {}}
            />, document.getElementById("container"));

        expect(layer).toBeTruthy();
        // layer removed
        expect(map.imageryLayers.get(0).show).toBe(false);

    });

    it('should remove layer if zoom resolution is greater than maxResolution', () => {
        const maxResolution = 1222; // ~ zoom 7 Web Mercator
        // create layers
        let layer = ReactDOM.render(
            <CesiumLayer
                type="osm"
                options={{
                    visibility: true,
                    maxResolution
                }}
                position={0}
                map={map}
                zoom={11}
                onImageryLayersTreeUpdate={() => {}}
            />, document.getElementById("container"));

        expect(layer).toBeTruthy();
        expect(map.imageryLayers.get(0).show).toBe(true);

        layer = ReactDOM.render(
            <CesiumLayer
                type="osm"
                options={{
                    visibility: true,
                    maxResolution
                }}
                position={0}
                map={map}
                zoom={0}
                onImageryLayersTreeUpdate={() => {}}
            />, document.getElementById("container"));

        expect(layer).toBeTruthy();
        // layer removed
        expect(map.imageryLayers.get(0).show).toBe(false);

    });

    it('should disable range limits with disableResolutionLimits options set to true', () => {
        const minResolution = 1222; // ~ zoom 7 Web Mercator
        const maxResolution = 39135; // ~ zoom 2 Web Mercator
        // create layers
        let layer = ReactDOM.render(
            <CesiumLayer
                type="osm"
                options={{
                    visibility: true,
                    minResolution,
                    maxResolution
                }}
                position={0}
                map={map}
                zoom={0}
                onImageryLayersTreeUpdate={() => {}}
            />, document.getElementById("container"));

        expect(layer).toBeTruthy();
        // layer removed because is outside of limits
        expect(map.imageryLayers.length).toBe(0);

        layer = ReactDOM.render(
            <CesiumLayer
                type="osm"
                options={{
                    visibility: true,
                    minResolution,
                    maxResolution,
                    disableResolutionLimits: true
                }}
                position={0}
                map={map}
                zoom={0}
                onImageryLayersTreeUpdate={() => {}}
            />, document.getElementById("container"));

        expect(layer).toBeTruthy();
        expect(map.imageryLayers.length).toBe(1);

    });

    it('Create a 3d tiles layer', (done) => {
        const options = {
            type: '3dtiles',
            url: '/tileset.json',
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
            }
        };
        // create layers
        const cmp = ReactDOM.render(
            <CesiumLayer
                type="3dtiles"
                options={options}
                map={map}
            />, document.getElementById('container'));
        expect(cmp).toBeTruthy();
        waitFor(()=>{
            return expect(cmp.layer.getResource()).toBeTruthy();
        }).then(()=>{
            expect(cmp.layer.getResource().request.url).toBe('/tileset.json');
            done();
        }).catch(done);
    });

    it('Use proxy when needed', (done) => {
        const options = {
            type: '3dtiles',
            url: 'http://service.org/tileset.json',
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
            forceProxy: true
        };
        mockAxios.onGet().networkError();
        // create layers
        const cmp = ReactDOM.render(
            <CesiumLayer
                type="3dtiles"
                options={options}
                map={map}
            />, document.getElementById('container'));
        expect(cmp).toBeTruthy();
        waitFor(()=>{
            return expect(cmp.layer.getResource()).toBeTruthy();
        }).then(()=>{
            expect(cmp.layer.getResource().request.url).toBe('/mapstore/proxy/?url=http%3A%2F%2Fservice.org%2Ftileset.json');
            done();
        }).catch(done);
    });

    it('should create a 3d tiles layer with visibility set to false', () => {
        const options = {
            type: '3dtiles',
            url: 'http://service.org/tileset.json',
            title: 'Title',
            visibility: false,
            bbox: {
                crs: 'EPSG:4326',
                bounds: {
                    minx: -180,
                    miny: -90,
                    maxx: 180,
                    maxy: 90
                }
            }
        };
        // create layers
        const cmp = ReactDOM.render(
            <CesiumLayer
                type="3dtiles"
                options={options}
                map={map}
            />, document.getElementById('container'));
        expect(cmp).toBeTruthy();
        expect(cmp.layer).toBeTruthy();
        expect(cmp.layer.getTileSet).toBeTruthy();
        expect(cmp.layer.getTileSet()).toBe(undefined);
    });
    // skipping because randomly fails in CI see https://github.com/geosolutions-it/MapStore2/issues/11691
    it.skip('should create a 3d tiles layer with and offset applied to the height', (done) => {
        Cesium.Cesium3DTileset.fromUrl = () => {
            const tileset = new Cesium.Cesium3DTileset({
                dynamicScreenSpaceError: false
            });
            tileset._root = {
                updateTransform: () => {},
                boundingSphere: new Cesium.BoundingSphere(),
                computedTransform: new Cesium.Matrix4(),
                updateVisibility: () => {},
                updateExpiration: () => {},
                destroy: () => {},
                tileset: {
                    _maximumPriority: {},
                    _minimumPriority: {},
                    _priorityHolder: {}
                }
            };
            tileset.destroy = () => {};
            return Promise.resolve(tileset);
        };
        mockAxios.onGet().reply(() =>{
            return [200, tilesetMock];
        });
        const options = {
            type: '3dtiles',
            url: '/test/tileset.json',
            title: 'Title',
            visibility: true,
            heightOffset: 100,
            bbox: {
                crs: 'EPSG:4326',
                bounds: {
                    minx: -180,
                    miny: -90,
                    maxx: 180,
                    maxy: 90
                }
            }
        };
        // create layers
        const cmp = ReactDOM.render(
            <CesiumLayer
                type="3dtiles"
                options={options}
                map={map}
            />, document.getElementById('container'));
        expect(cmp).toBeTruthy();
        expect(cmp.layer).toBeTruthy();
        waitFor(() => expect(!!cmp.layer.getTileSet()).toBe(true))
            .then(() => {
                expect(Cesium.Matrix4.toArray(cmp.layer.getTileSet().modelMatrix).map(Math.round)).toEqual(
                    [
                        1, 0, 0, 0,
                        0, 1, 0, 0,
                        0, 0, 1, 0,
                        100, 0, 0, 1
                    ]
                );
                done();
            })
            .catch(done);
    });
    // skipping because randomly fails in CI see https://github.com/geosolutions-it/MapStore2/issues/11691
    it.skip('should not crash if the heightOffset is not a number', (done) => {

        Cesium.Cesium3DTileset.fromUrl = () => Promise.resolve(new Cesium.Cesium3DTileset());
        mockAxios.onGet().reply(()=>{
            return [200, tilesetMock];
        });
        const options = {
            type: '3dtiles',
            url: 'http://test/tileset.json',
            title: 'Title',
            visibility: true,
            heightOffset: NaN,
            bbox: {
                crs: 'EPSG:4326',
                bounds: {
                    minx: -180,
                    miny: -90,
                    maxx: 180,
                    maxy: 90
                }
            }
        };
        // create layers
        const cmp = ReactDOM.render(
            <CesiumLayer
                type="3dtiles"
                options={options}
                map={map}
            />, document.getElementById('container'));
        expect(cmp).toBeTruthy();
        expect(cmp.layer).toBeTruthy();
        waitFor(() => expect(!!cmp.layer.getTileSet()).toBe(true))
            .then(() => {
                expect(Cesium.Matrix4.toArray(cmp.layer.getTileSet().modelMatrix)).toEqual(
                    [
                        1, 0, 0, 0,
                        0, 1, 0, 0,
                        0, 0, 1, 0,
                        0, 0, 0, 1
                    ]
                );
                done();
            }).catch(done);
    });

    it('should create a vector layer', () => {
        const options = {
            type: 'vector',
            features: [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [0, 0] } }],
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
            }
        };
        // create layers
        const cmp = ReactDOM.render(
            <CesiumLayer
                type="vector"
                options={options}
                map={map}
            />, document.getElementById('container'));
        expect(cmp).toBeTruthy();
        expect(cmp.layer).toBeTruthy();
        expect(cmp.layer.styledFeatures).toBeTruthy();
        expect(cmp.layer.detached).toBe(true);
        expect(cmp.layer.styledFeatures._features.length).toBe(1);
    });
    it('should create a vector layer queryable', () => {
        const options = {
            type: 'vector',
            features: [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [0, 0] } }],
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
            queryable: false
        };
        // create layers
        const cmp = ReactDOM.render(
            <CesiumLayer
                type="vector"
                options={options}
                map={map}
            />, document.getElementById('container'));
        expect(cmp).toBeTruthy();
        expect(cmp.layer).toBeTruthy();
        expect(cmp.layer.styledFeatures).toBeTruthy();
        expect(cmp.layer.detached).toBe(true);
        expect(cmp.layer.styledFeatures._queryable).toBe(false);
        expect(cmp.layer.styledFeatures._features.length).toBe(1);
    });
    it('should create a vector layer with interactive legend filter', () => {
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
        const cmp = ReactDOM.render(
            <CesiumLayer
                type="vector"
                options={options}
                map={map}
            />, document.getElementById('container'));
        expect(cmp).toBeTruthy();
        expect(cmp.layer).toBeTruthy();
        expect(cmp.layer.styledFeatures).toBeTruthy();
        expect(cmp.layer.detached).toBe(true);
        const renderedFeatsNum = cmp.layer.styledFeatures._features.filter(cmp.layer.styledFeatures._featureFilter).length;
        const filteredFeatsNum = 1;
        expect(renderedFeatsNum).toEqual(filteredFeatsNum);
    });
    it('should create a wfs layer', () => {
        const options = {
            type: 'wfs',
            url: 'geoserver/wfs',
            title: 'Title',
            name: 'workspace:layer',
            id: 'ws:layer_id',
            visibility: true,
            bbox: {
                crs: 'EPSG:4326',
                bounds: {
                    minx: -180,
                    miny: -90,
                    maxx: 180,
                    maxy: 90
                }
            }
        };
        // create layers
        const cmp = ReactDOM.render(
            <CesiumLayer
                type="wfs"
                options={options}
                map={map}
            />, document.getElementById('container'));
        expect(cmp).toBeTruthy();
        expect(cmp.layer).toBeTruthy();
        expect(cmp.layer.styledFeatures).toBeTruthy();
        expect(cmp.layer.styledFeatures._features.length).toBe(0);
        expect(cmp.layer.styledFeatures._msId).toBe('ws:layer_id');
        expect(cmp.layer.styledFeatures._queryable).toBe(true);
        expect(cmp.layer.detached).toBe(true);
    });
    ['qgis', 'no-vendor'].forEach(serverType => {
        ['all', 'bbox'].forEach(strategy => {
            it(`uses standard WFS filters for ${serverType} with the ${strategy} strategy`, async() => {
                mockAxios.onPost('/ows').reply(200, { type: 'FeatureCollection', features: [] });
                // without rendering Cesium does not raise its own moveEnd, that would restart the bbox debounce
                map.useDefaultRenderLoop = false;
                map.camera.setView({
                    destination: Cesium.Cartesian3.fromDegrees(0, 0, 1000000),
                    orientation: { heading: 0, pitch: -Math.PI / 2, roll: 0 }
                });
                ReactDOM.render(<CesiumLayer
                    type="wfs"
                    options={{
                        type: 'wfs',
                        url: '/ows',
                        name: 'trees',
                        id: 'qgis-wfs',
                        visibility: true,
                        serverType,
                        strategy,
                        layerFilter: { filters: [{ format: 'cql', body: 'height > 5' }] }
                    }}
                    map={map}/>, document.getElementById('container'));
                if (strategy === 'bbox') {
                    map.camera.moveEnd.raiseEvent();
                }
                await waitFor(() => expect(mockAxios.history.post.length).toBeGreaterThan(0));
                const request = mockAxios.history.post[0];
                expect(request.data).toContain('<wfs:GetFeature');
                expect(request.data).toContain('<wfs:Query typeName="trees"');
                expect(request.data).toContain('<ogc:PropertyIsGreaterThan>');
                expect(request.data.includes('<ogc:BBOX>')).toBe(strategy === 'bbox');
                expect(mockAxios.history.get.length).toBe(0);
            });
        });
    });
    it('does not request features after a wfs layer with the bbox strategy is removed', (done) => {
        mockAxios.onPost('/ows').reply(200, { type: 'FeatureCollection', features: [] });
        map.camera.setView({
            destination: Cesium.Cartesian3.fromDegrees(0, 0, 1000000),
            orientation: { heading: 0, pitch: -Math.PI / 2, roll: 0 }
        });
        ReactDOM.render(<CesiumLayer
            type="wfs"
            options={{
                type: 'wfs',
                url: '/ows',
                name: 'trees',
                id: 'qgis-wfs',
                visibility: true,
                serverType: 'no-vendor',
                strategy: 'bbox'
            }}
            map={map}/>, document.getElementById('container'));
        map.camera.moveEnd.raiseEvent();
        ReactDOM.unmountComponentAtNode(document.getElementById('container'));
        // the bbox request is debounced by 300ms after the camera stops
        setTimeout(() => {
            try {
                expect(mockAxios.history.post.length).toBe(0);
                done();
            } catch (e) {
                done(e);
            }
        }, 500);
    });
    it('recreates a wfs layer when its URL changes', () => {
        const options = {
            type: 'wfs',
            url: 'geoserver/old-wfs',
            title: 'Title',
            name: 'workspace:layer',
            id: 'ws:layer_id',
            visibility: true
        };
        let component = ReactDOM.render(
            <CesiumLayer
                type="wfs"
                options={options}
                map={map}
            />, document.getElementById('container'));
        const oldLayer = component.layer;
        component = ReactDOM.render(
            <CesiumLayer
                type="wfs"
                options={{ ...options, url: 'geoserver/new-wfs' }}
                map={map}
            />, document.getElementById('container'));
        expect(component.layer).toNotBe(oldLayer);
    });
    it('should create a non-queriable wfs layer', () => {
        const options = {
            type: 'wfs',
            url: 'geoserver/wfs',
            title: 'Title',
            name: 'workspace:layer',
            id: 'ws:layer_id',
            visibility: true,
            queryable: false,
            bbox: {
                crs: 'EPSG:4326',
                bounds: {
                    minx: -180,
                    miny: -90,
                    maxx: 180,
                    maxy: 90
                }
            }
        };
        // create layers
        const cmp = ReactDOM.render(
            <CesiumLayer
                type="wfs"
                options={options}
                map={map}
            />, document.getElementById('container'));
        expect(cmp.layer.styledFeatures._queryable).toBe(false);
    });
    it('reloads a wfs layer with the new service name', (done) => {
        mockAxios.onGet().reply(200, {type: 'FeatureCollection', features: []});
        const options = {
            type: 'wfs',
            url: '/geoserver/wfs',
            title: 'Title',
            name: 'workspace:old_layer',
            id: 'wfs-name-change',
            visibility: true
        };
        ReactDOM.render(
            <CesiumLayer type={options.type}
                options={options} map={map}/>, document.getElementById('container'));

        waitFor(() => expect(mockAxios.history.get.some(({url}) =>
            decodeURIComponent(url).includes('typeName=workspace:old_layer'))).toBe(true))
            .then(() => {
                ReactDOM.render(
                    <CesiumLayer type={options.type}
                        options={{...options, name: 'workspace:new_layer'}} map={map}/>, document.getElementById('container'));
                return waitFor(() => expect(mockAxios.history.get.some(({url}) =>
                    decodeURIComponent(url).includes('typeName=workspace:new_layer'))).toBe(true));
            })
            .then(() => done())
            .catch(done);
    });

    it('should create a bil terrain provider from wms layer (deprecated)', (done) => {
        const options = {
            type: "wms",
            useForElevation: true,
            url: "/geoserver/wms",
            name: "workspace:layername",
            littleendian: false,
            visibility: true,
            crs: 'CRS:84'
        };
        // create layers
        const cmp = ReactDOM.render(
            <CesiumLayer
                type={options.type}
                options={options}
                map={map}
            />, document.getElementById('container'));
        expect(cmp).toBeTruthy();
        waitFor(() => {
            return expect(cmp.layer).toBeTruthy();
        }).then(() => {
            expect(cmp.layer._options.url).toEqual('/geoserver/wms');
            expect(cmp.layer._options.proxy.proxy).toBeFalsy();
            done();
        });
    });

    it('should create a bil terrain provider from wms layer with no proxy (deprecated)', (done) => {
        const options = {
            type: "wms",
            useForElevation: true,
            url: "/geoserver/wms",
            name: "workspace:layername",
            littleendian: false,
            visibility: true,
            crs: 'CRS:84'
        };
        // create layers
        const cmp = ReactDOM.render(
            <CesiumLayer
                type={options.type}
                options={options}
                map={map}
            />, document.getElementById('container'));
        expect(cmp).toBeTruthy();
        expect(cmp.layer).toBeTruthy();
        expect(cmp.layer._options.url).toEqual('/geoserver/wms');
        expect(cmp.layer._options.proxy.proxy).toBeFalsy();
        done();

    });

    it('should create a bil terrain provider with wms config', (done) => {

        const options = {
            type: "terrain",
            provider: "wms",
            url: "/geoserver/wms",
            name: "workspace:layername",
            littleendian: false,
            visibility: true,
            crs: 'CRS:84'
        };

        // Create layers
        const cmp = ReactDOM.render(
            <CesiumLayer
                type={options.type}
                options={options}
                map={map}
            />, document.getElementById('container'));

        // Assert that component is rendered
        expect(cmp).toBeTruthy();
        expect(cmp.layer.layerName).toBe(options.name);


        // Wait for the component's layer to be ready
        waitFor(() => {
            return expect(cmp.layer).toBeTruthy();
        })
            .then(() => {
                cmp.layer.terrainProvider.then((terrainProvider)=>{
                    expect(terrainProvider._options.url).toEqual('/geoserver/wms');
                    const proxy = terrainProvider._options.proxy;
                    expect(proxy).toBeTruthy(); // Ensure proxy is defined
                    expect(proxy.proxy).toBeFalsy();
                    done(); // Complete the test
                }).catch(err=>{
                    done(err);
                });
            })
            .catch(err => {
                done(err); // Handle errors for waitFor
            });
    });

    it('should create a bil terrain provider with wms config (no proxy url)', (done) => {
        const options = {
            type: "terrain",
            provider: "wms",
            url: "/geoserver/wms",
            name: "workspace:layername",
            littleendian: false,
            visibility: true,
            crs: 'CRS:84'
        };
        // create layers
        const cmp = ReactDOM.render(
            <CesiumLayer
                type={options.type}
                options={options}
                map={map}
            />, document.getElementById('container'));
        expect(cmp).toBeTruthy();
        expect(cmp.layer).toBeTruthy();
        expect(cmp.layer.layerName).toBe(options.name);
        cmp.layer.terrainProvider.then((terrainProvider)=>{
            expect(terrainProvider._options.url).toEqual('/geoserver/wms');
            expect(cmp.layer.terrainProvider._options.proxy.proxy).toBeFalsy();
        }).catch((err)=>{
            done(err);
        });
        done();
    });

    it('should create a cesium terrain provider', () => {
        const options = {
            type: "terrain",
            provider: "cesium",
            url: "https://terrain-provider-service-url/?key={apiKey}",
            visibility: true,
            options: {
                credit: '<p>credits</p>'
            }
        };
        // create layers
        const cmp = ReactDOM.render(
            <CesiumLayer
                type={options.type}
                options={options}
                map={map}
            />, document.getElementById('container'));
        expect(cmp).toBeTruthy();
        expect(cmp.layer).toBeTruthy();
        expect(cmp.layer.terrainProvider).toBeTruthy();
    });
    it('should not reset the globe terrain provider when the terrain layer is recreated on update', (done) => {
        const options = {
            type: "terrain",
            provider: "wms",
            url: "/geoserver/wms",
            name: "workspace:layername",
            visibility: true,
            options: {
                crs: 'CRS:84'
            }
        };
        const layer = Layers.createLayer('terrain', options, map);
        layer.add();
        // updating one of the watched properties recreates the layer implementation,
        // this must not detach the terrain currently applied to the scene
        // while the new one is loading (see #12579 regression)
        Layers.updateLayer('terrain', layer, { ...options, securityToken: 'token' }, options, map);
        layer.terrainProvider.then((provider) => {
            return waitFor(() => expect(map.scene.globe.terrainProvider).toBe(provider));
        }).then(() => done()).catch(done);
    });
    it('should not override the active terrain when removing a deselected terrain layer', (done) => {
        const wmsOptions = {
            type: "terrain",
            provider: "wms",
            url: "/geoserver/wms",
            name: "workspace:layername",
            visibility: true,
            options: {
                crs: 'CRS:84'
            }
        };
        const ellipsoidOptions = {
            type: "terrain",
            provider: "ellipsoid",
            visibility: false
        };
        // the ellipsoid terrain is initially the active one
        const ellipsoidLayer = Layers.createLayer('terrain', ellipsoidOptions, map);
        ellipsoidLayer.add();
        // the wms terrain gets activated, then the deselected ellipsoid layer is removed,
        // the scene must keep the wms terrain (see terrain switch from background selector)
        const wmsLayer = Layers.createLayer('terrain', wmsOptions, map);
        wmsLayer.add();
        ellipsoidLayer.remove();
        wmsLayer.terrainProvider.then((provider) => {
            return waitFor(() => expect(map.scene.globe.terrainProvider).toBe(provider));
        }).then(() => done()).catch(done);
    });
    it('should fallback to the ellipsoid terrain when the terrain provider fails to load', (done) => {
        const options = {
            type: "terrain",
            provider: "cesium",
            // connection refused, simulates an unreachable server or a CORS error
            url: "https://localhost:1/terrain/",
            visibility: true
        };
        const layer = Layers.createLayer('terrain', options, map);
        layer.add();
        waitFor(() => expect(map.scene.globe.terrainProvider instanceof Cesium.EllipsoidTerrainProvider).toBe(true))
            .then(() => done()).catch(done);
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
            <CesiumLayer
                type={options.type}
                options={options}
                map={map}
            />, document.getElementById('container'));
        expect(cmp).toBeTruthy();
        expect(cmp.layer).toBeTruthy();
        expect(cmp.layer.getElevation).toBeTruthy();
    });
    it('should add the elevation layer to the map imagery layers when no proxy is needed', (done) => {
        const url = 'https://host-sample/geoserver/wms';
        // the detection request succeeds, the server is reachable without the proxy
        mockAxios.onGet(url).reply(200);
        const options = {
            type: 'elevation',
            provider: 'wms',
            url,
            name: 'workspace:layername',
            visibility: true
        };
        const cmp = ReactDOM.render(
            <CesiumLayer
                type={options.type}
                options={options}
                map={map}
            />, document.getElementById('container'));
        // the proxy detection request is asynchronous,
        // once completed the elevation layer must be part of the imagery layers
        // so Cesium can request its tiles and make them available to the getElevation function
        waitFor(() => expect(map.imageryLayers.length).toBe(1))
            .then(() => {
                expect(map.imageryLayers._layers[0]._imageryProvider.getElevation).toBeTruthy();
                expect(cmp.layer.getElevation).toBeTruthy();
                done();
            }).catch(done);
    });
    it('should add the elevation layer to the map imagery layers when forceProxy is set in the options', (done) => {
        const options = {
            type: 'elevation',
            provider: 'wms',
            url: 'https://host-sample/geoserver/wms',
            name: 'workspace:layername',
            visibility: true,
            forceProxy: true
        };
        ReactDOM.render(
            <CesiumLayer
                type={options.type}
                options={options}
                map={map}
            />, document.getElementById('container'));
        waitFor(() => expect(map.imageryLayers.length).toBe(1))
            .then(() => {
                expect(map.imageryLayers._layers[0]._imageryProvider.getElevation).toBeTruthy();
                done();
            }).catch(done);
    });
    it('should recreate the elevation layer with the proxy and add it when the proxy detection fails', (done) => {
        const url = 'https://host-failing-cors/geoserver/wms';
        // a network/CORS-like failure of the detection request marks the url as in need of the proxy
        mockAxios.onGet(url).networkError();
        const options = {
            type: 'elevation',
            provider: 'wms',
            url,
            name: 'workspace:layername',
            visibility: true
        };
        ReactDOM.render(
            <CesiumLayer
                type={options.type}
                options={options}
                map={map}
            />, document.getElementById('container'));
        waitFor(() => expect(map.imageryLayers.length).toBe(1))
            .then(() => {
                expect(map.imageryLayers._layers[0]._imageryProvider.getElevation).toBeTruthy();
                setProxyCacheByUrl(url, undefined);
                done();
            }).catch(done);
    });
    it('creates a arcgis layer', (done) => {
        const options = {
            type: 'arcgis',
            url: '/arcgis/MapServer/',
            name: '1',
            visibility: true
        };
        ReactDOM.render(
            <CesiumLayer type={options.type}
                options={options} map={map}/>, document.getElementById("container"));

        waitFor(() => {
            return expect(map.imageryLayers.length).toBe(1);
        }).then(() => {
            try {
                expect(map.imageryLayers._layers[0]._imageryProvider._resource._url).toBe('/arcgis/MapServer/');
                expect(map.imageryLayers._layers[0]._imageryProvider.layers).toBe('1');
            } catch (e) {
                done(e);
            }
            done();
        }).catch(done);
    });
    it('recreates an arcgis layer with the new service name', (done) => {
        const url = '/arcgis/MapServer/';
        mockAxios.onGet(url).reply(200);
        const options = {
            id: 'arcgis-name-change',
            type: 'arcgis',
            url,
            name: '1',
            visibility: true,
            opacity: 0.7
        };
        const component = ReactDOM.render(
            <CesiumLayer type={options.type}
                options={options}
                map={map}
                onImageryLayersTreeUpdate={() => {}}/>, document.getElementById("container"));

        waitFor(() => expect(map.imageryLayers.length).toBe(1))
            .then(() => {
                const originalLayer = component.layer;
                ReactDOM.render(
                    <CesiumLayer type={options.type}
                        options={{...options, name: '2'}}
                        map={map}
                        onImageryLayersTreeUpdate={() => {}}/>, document.getElementById("container"));
                return waitFor(() => {
                    expect(component.layer).toNotBe(originalLayer);
                    expect(map.imageryLayers._layers[0]._imageryProvider.layers).toBe('2');
                    expect(map.imageryLayers._layers[0].alpha).toBe(0.7);
                });
            })
            .then(() => done())
            .catch(done);
    });
    it('reloads an arcgis feature layer with the new service name', (done) => {
        mockAxios.onGet().reply(200, {type: 'FeatureCollection', features: []});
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
            <CesiumLayer type={options.type}
                options={options} map={map}/>, document.getElementById("container"));

        waitFor(() => expect(mockAxios.history.get.some(({url}) => url.includes('/0/query'))).toBe(true))
            .then(() => {
                const originalLayer = component.layer;
                ReactDOM.render(
                    <CesiumLayer type={options.type}
                        options={{...options, name: '1'}} map={map}/>, document.getElementById("container"));
                return waitFor(() => {
                    expect(component.layer).toNotBe(originalLayer);
                    expect(mockAxios.history.get.some(({url}) => url.includes('/1/query'))).toBe(true);
                });
            })
            .then(() => done())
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
                filterFields: [{ attribute: 'NAME', operator: 'ilike', value: 'a', type: 'string', groupId: 1 }]
            }
        };
        ReactDOM.render(
            <CesiumLayer type={options.type}
                options={options} map={map}/>, document.getElementById("container"));
        waitFor(() => expect(mockAxios.history.get.some(({ url, params }) =>
            url.includes('/0/query') && `${params?.where}`.indexOf('UPPER(NAME) LIKE UPPER') !== -1
        )).toBe(true))
            .then(() => done())
            .catch(done);
    });
    it('rebuilds an arcgis feature layer when the synced filter changes', (done) => {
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
            filterObj: filterOn('a')
        };
        const component = ReactDOM.render(
            <CesiumLayer type={options.type}
                options={options} map={map}/>, document.getElementById("container"));
        waitFor(() => expect(mockAxios.history.get.some(({ url }) => url.includes('/0/query'))).toBe(true))
            .then(() => {
                const originalLayer = component.layer;
                ReactDOM.render(
                    <CesiumLayer type={options.type}
                        options={{ ...options, filterObj: filterOn('b') }} map={map}/>, document.getElementById("container"));
                return waitFor(() => expect(component.layer).toNotBe(originalLayer));
            })
            .then(() => done())
            .catch(done);
    });

    it('ensure proxy usage in Model layer', (done) => {

        const options = {
            type: "model",
            // url that fails
            url: "https://test-CORS/test.ifc",
            visibility: true,
            format: 'ifc'
        };

        mockAxios.onGet().networkError();

        ReactDOM.render(
            <CesiumLayer
                type={options.type}
                options={options}
                map={map}
            />, document.getElementById('container'));

        waitFor(() => expect(mockAxios.history.get.length).toBe(2))
            .then(() => {
                // Check if the API call was made
                expect(mockAxios.history.get[0].url).toBe('https://test-CORS/test.ifc');
                // ensure calling from proxy URL (CORS test is performed on fetch before this call)
                expect(mockAxios.history.get[1].url.includes('/proxy')).toBe(true); // Check the URL
                expect(mockAxios.history.get[1].url.includes('?url=https%3A%2F%2Ftest-cors%2Ftest.ifc')).toBe(true);
                done();
            })
            .catch(done);
    });

    describe('FlatGeobuf', () => {
        // Use a test fixture URL but don't depend on the load completing.
        // The tests below verify the plugin's surface (accessors) and the
        // update-handler behavior (style change reuses the existing
        // GeoJSONStyledFeatures instead of recreating the layer).
        const baseOptions = {
            type: 'flatgeobuf',
            url: 'base/web/client/test-resources/flatgeobuf/UScounties_subset.fgb',
            title: 'us-counties',
            name: 'us-counties',
            visibility: true,
            metadata: { geometryType: 3 } // Polygon
        };

        it('identifies meaningful capped rect refinements', () => {
            const loadedRect = {
                capped: true,
                rect: { minX: 0, minY: 0, maxX: 100, maxY: 100 }
            };
            expect(isMeaningfulCappedRectRefinement(
                loadedRect,
                { minX: 0, minY: 0, maxX: 100, maxY: 100 }
            )).toBe(false);
            expect(isMeaningfulCappedRectRefinement(
                loadedRect,
                { minX: 1, minY: 1, maxX: 99, maxY: 99 }
            )).toBe(false);
            expect(isMeaningfulCappedRectRefinement(
                loadedRect,
                { minX: 25, minY: 25, maxX: 75, maxY: 75 }
            )).toBe(true);
            expect(isMeaningfulCappedRectRefinement(
                loadedRect,
                { minX: 50, minY: 50, maxX: 150, maxY: 150 }
            )).toBe(false);
            expect(isMeaningfulCappedRectRefinement(
                { ...loadedRect, capped: false },
                { minX: 25, minY: 25, maxX: 75, maxY: 75 }
            )).toBe(false);
        });

        it('exposes getStyledFeatures and getInferredGeometryType accessors', () => {
            const cmp = ReactDOM.render(
                <CesiumLayer
                    type="flatgeobuf"
                    options={baseOptions}
                    map={map}
                />, document.getElementById('container'));
            expect(cmp).toBeTruthy();
            expect(cmp.layer).toBeTruthy();
            expect(cmp.layer.detached).toBe(true);
            expect(typeof cmp.layer.getStyledFeatures).toBe('function');
            expect(typeof cmp.layer.getInferredGeometryType).toBe('function');
            expect(cmp.layer.getStyledFeatures()).toBeTruthy();
        });

        it('reuses the same styledFeatures instance on style-only change (no recreate)', () => {
            const cmp = ReactDOM.render(
                <CesiumLayer
                    type="flatgeobuf"
                    options={baseOptions}
                    map={map}
                />, document.getElementById('container'));
            const layerBefore = cmp.layer;
            const styledFeaturesBefore = cmp.layer.getStyledFeatures();
            expect(styledFeaturesBefore).toBeTruthy();

            // Re-render with a style change. The update handler must
            // reapply the style on the existing styledFeatures rather
            // than recreating the layer (which would refetch features).
            ReactDOM.render(
                <CesiumLayer
                    type="flatgeobuf"
                    options={{
                        ...baseOptions,
                        style: { format: 'geostyler', body: { rules: [] } }
                    }}
                    map={map}
                />, document.getElementById('container'));
            // Same wrapper-held layer object: update returned null.
            expect(cmp.layer).toBe(layerBefore);
            // Same GeoJSONStyledFeatures instance: features stay loaded.
            expect(cmp.layer.getStyledFeatures()).toBe(styledFeaturesBefore);
        });

        it('recreates the layer when maxFeaturesInView changes', () => {
            const cmp = ReactDOM.render(
                <CesiumLayer
                    type="flatgeobuf"
                    options={{
                        ...baseOptions,
                        maxFeaturesInView: 1
                    }}
                    map={map}
                />, document.getElementById('container'));
            const layerBefore = cmp.layer;
            expect(layerBefore).toBeTruthy();

            ReactDOM.render(
                <CesiumLayer
                    type="flatgeobuf"
                    options={{
                        ...baseOptions,
                        maxFeaturesInView: 2
                    }}
                    map={map}
                />, document.getElementById('container'));
            expect(cmp.layer).toNotBe(layerBefore);
            expect(cmp.layer.getStyledFeatures()).toBeTruthy();
        });
    });

    describe('layers created asynchronously (Promise)', () => {
        const createProvider = () => new Cesium.UrlTemplateImageryProvider({ url: 'https://async.test/{z}/{x}/{y}.png' });
        beforeEach(() => {
            Layers.registerType('async-test-resolve', () => Promise.resolve(createProvider()));
            Layers.registerType('async-test-reject', () => Promise.reject(new Error('creation error')));
            Layers.registerType('async-test-null', () => Promise.resolve(null));
        });
        it('adds the provider only once for visible layers', () => {
            const cmp = ReactDOM.render(
                <CesiumLayer type="async-test-resolve" options={{ id: 'async', name: 'async', visibility: true }}
                    map={map} onImageryLayersTreeUpdate={() => {}}/>, document.getElementById('container'));
            expect(cmp).toBeTruthy();
            return waitFor(() => expect(map.imageryLayers.length).toBe(1))
                .then(() => new Promise((resolve) => setTimeout(resolve, 50)))
                .then(() => {
                    expect(map.imageryLayers.length).toBe(1);
                    expect(cmp.layer.layerId).toBe('async');
                    expect(cmp.layer.layerName).toBe('async');
                });
        });
        it('does not add the provider for hidden layers until they become visible', () => {
            const options = { id: 'async', name: 'async', visibility: false };
            let cmp = ReactDOM.render(
                <CesiumLayer type="async-test-resolve" options={options}
                    map={map} onImageryLayersTreeUpdate={() => {}}/>, document.getElementById('container'));
            return waitFor(() => expect(typeof cmp.layer.then).toBe('undefined'))
                .then(() => {
                    expect(map.imageryLayers.length).toBe(0);
                    cmp = ReactDOM.render(
                        <CesiumLayer type="async-test-resolve" options={{ ...options, visibility: true }}
                            map={map} onImageryLayersTreeUpdate={() => {}}/>, document.getElementById('container'));
                    return waitFor(() => expect(map.imageryLayers.length).toBe(1));
                });
        });
        it('calls onCreationError when the promise is rejected', () => {
            const errors = [];
            ReactDOM.render(
                <CesiumLayer type="async-test-reject" options={{ id: 'async', visibility: true }}
                    onCreationError={(opts) => errors.push(opts)}
                    map={map} onImageryLayersTreeUpdate={() => {}}/>, document.getElementById('container'));
            return waitFor(() => expect(errors.length).toBe(1))
                .then(() => {
                    expect(errors[0].id).toBe('async');
                    expect(map.imageryLayers.length).toBe(0);
                });
        });
        it('does not update the layer when the promise resolves after the unmount', () => {
            let resolveLayer;
            Layers.registerType('async-test-pending', () => new Promise((resolve) => { resolveLayer = resolve; }));
            const loading = [];
            const cmp = ReactDOM.render(
                <CesiumLayer type="async-test-pending" options={{ id: 'async', name: 'async', visibility: true }}
                    onLayerLoading={(id) => loading.push(id)}
                    map={map} onImageryLayersTreeUpdate={() => {}}/>, document.getElementById('container'));
            const pending = cmp.layer;
            ReactDOM.unmountComponentAtNode(document.getElementById('container'));
            const provider = createProvider();
            resolveLayer(provider);
            return new Promise((resolve) => setTimeout(resolve, 50))
                .then(() => {
                    expect(cmp.layer).toBe(pending);
                    expect(provider.layerId).toBe(undefined);
                    expect(loading.length).toBe(0);
                    expect(map.imageryLayers.length).toBe(0);
                });
        });
        it('does not call onCreationError when the promise is rejected after the unmount', () => {
            let rejectLayer;
            Layers.registerType('async-test-pending', () => new Promise((resolve, reject) => { rejectLayer = reject; }));
            const errors = [];
            ReactDOM.render(
                <CesiumLayer type="async-test-pending" options={{ id: 'async', visibility: true }}
                    onCreationError={(opts) => errors.push(opts)}
                    map={map} onImageryLayersTreeUpdate={() => {}}/>, document.getElementById('container'));
            ReactDOM.unmountComponentAtNode(document.getElementById('container'));
            rejectLayer(new Error('creation error'));
            return new Promise((resolve) => setTimeout(resolve, 50))
                .then(() => expect(errors.length).toBe(0));
        });
        it('calls onCreationError when the promise resolves null', () => {
            const errors = [];
            ReactDOM.render(
                <CesiumLayer type="async-test-null" options={{ id: 'async', visibility: true }}
                    onCreationError={(opts) => errors.push(opts)}
                    map={map} onImageryLayersTreeUpdate={() => {}}/>, document.getElementById('container'));
            return waitFor(() => expect(errors.length).toBe(1))
                .then(() => expect(map.imageryLayers.length).toBe(0));
        });
    });
});

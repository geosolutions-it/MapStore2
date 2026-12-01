/**
 * Copyright 2015, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import expect from 'expect';
import React from 'react';
import ReactDOM from 'react-dom';
import ReactTestUtils from 'react-dom/test-utils';
import GET_CAP_RESPONSE from 'raw-loader!../../../../../test-resources/wms/GetCapabilities-1.1.1.xml';
import Display from '../Display';
import Select from 'react-select';
import MockAdapter from "axios-mock-adapter";
import axios from "../../../../../libs/ajax";
import { ServerTypes } from '../../../../../utils/LayersUtils';
let mockAxios;
describe('test Layer Properties Display module component', () => {
    beforeEach((done) => {
        document.body.innerHTML = '<div id="container"></div>';
        mockAxios = new MockAdapter(axios);
        setTimeout(done);
    });

    afterEach((done) => {
        ReactDOM.unmountComponentAtNode(document.getElementById("container"));
        document.body.innerHTML = '';
        mockAxios.restore();
        setTimeout(done);
    });

    it('tests Display component', () => {
        const l = {
            name: 'layer00',
            title: 'Layer',
            visibility: true,
            storeIndex: 9,
            type: 'shapefile',
            url: 'fakeurl'
        };
        const settings = {
            options: {opacity: 1}
        };

        // wrap in a stateful component, stateless components render return null
        // see: https://facebook.github.io/react/docs/top-level-api.html#reactdom.render
        const comp = ReactDOM.render(<Display element={l} settings={settings} />, document.getElementById("container"));
        expect(comp).toBeTruthy();
        const inputs = ReactTestUtils.scryRenderedDOMComponentsWithTag( comp, "input" );
        expect(inputs).toBeTruthy();
        expect(inputs.length).toBe(5);
        ReactTestUtils.Simulate.focus(inputs[0]);
        expect(inputs[0].value).toBe('100');
    });
    it('tests Display component for FlatGeobuf max features in view field', () => {
        const l = {
            name: 'layer00',
            title: 'Layer',
            visibility: true,
            storeIndex: 9,
            type: 'flatgeobuf',
            url: 'fakeurl',
            maxFeaturesInView: 7
        };
        const settings = {
            options: {opacity: 1}
        };
        const handlers = {
            onChange() {}
        };
        const spyOn = expect.spyOn(handlers, 'onChange');
        ReactDOM.render(<Display element={l} settings={settings} onChange={handlers.onChange}/>, document.getElementById("container"));
        const maxFeaturesInView = document.querySelector('[data-qa="display-max-features-in-view"]');
        expect(maxFeaturesInView).toBeTruthy();
        expect(maxFeaturesInView.value).toBe('7');
        expect(document.querySelector('.mapstore-info-popover')).toBeTruthy();
        ReactTestUtils.Simulate.change(maxFeaturesInView, { target: { value: '15' } });
        expect(spyOn.calls[0].arguments).toEqual([ 'maxFeaturesInView', 15 ]);
        ReactTestUtils.Simulate.change(maxFeaturesInView, { target: { value: '' } });
        expect(spyOn.calls[1].arguments).toEqual([ 'maxFeaturesInView', undefined ]);
    });
    it('tests Display component for wms for map viewer', () => {
        const l = {
            name: 'layer00',
            title: 'Layer',
            visibility: true,
            storeIndex: 9,
            type: 'wms',
            url: 'fakeurl'
        };
        const settings = {
            options: {opacity: 0.7}
        };
        const handlers = {
            onChange() {}
        };
        let spy = expect.spyOn(handlers, "onChange");
        // wrap in a stateful component, stateless components render return null
        // see: https://facebook.github.io/react/docs/top-level-api.html#reactdom.render
        const comp = ReactDOM.render(<Display element={l} settings={settings} onChange={handlers.onChange}/>, document.getElementById("container"));
        expect(comp).toBeTruthy();
        const inputs = ReactTestUtils.scryRenderedDOMComponentsWithTag( comp, "input" );
        expect(inputs).toBeTruthy();
        expect(inputs.length).toBe(16);
        ReactTestUtils.Simulate.focus(inputs[2]);
        expect(inputs[2].value).toBe('70');
        document.getElementById("container").querySelector('input[value="singleTile"]').click();
        expect(spy.calls.length).toBe(1);
    });
    it('tests Display component for wms for dashboard or geostory', () => {
        const l = {
            name: 'layer00',
            title: 'Layer',
            visibility: true,
            storeIndex: 9,
            type: 'wms',
            url: 'fakeurl'
        };
        const settings = {
            options: {opacity: 0.7}
        };
        const handlers = {
            onChange() {}
        };
        let spy = expect.spyOn(handlers, "onChange");
        // wrap in a stateful component, stateless components render return null
        // see: https://facebook.github.io/react/docs/top-level-api.html#reactdom.render
        const comp = ReactDOM.render(<Display element={l} hideInteractiveLegendOption settings={settings} onChange={handlers.onChange}/>, document.getElementById("container"));
        expect(comp).toBeTruthy();
        const inputs = ReactTestUtils.scryRenderedDOMComponentsWithTag( comp, "input" );
        expect(inputs).toBeTruthy();
        expect(inputs.length).toBe(15);
        ReactTestUtils.Simulate.focus(inputs[2]);
        expect(inputs[2].value).toBe('70');
        document.getElementById("container").querySelector('input[value="singleTile"]').click();
        expect(spy.calls.length).toBe(1);
    });
    it('tests coalesce exclude checkbox is available also for no-vendor wms servers', () => {
        const l = {
            name: 'layer00',
            title: 'Layer',
            visibility: true,
            storeIndex: 9,
            type: 'wms',
            url: 'fakeurl',
            serverType: ServerTypes.NO_VENDOR
        };
        const handlers = {
            onChange() {}
        };
        const spy = expect.spyOn(handlers, "onChange");
        ReactDOM.render(<Display element={l} settings={{ options: {} }} onChange={handlers.onChange}/>, document.getElementById("container"));
        const container = document.getElementById("container");
        expect(container.querySelector('.ms-wms-cache-options')).toBeFalsy();
        const coalesce = container.querySelector('input[value="coalesce"]');
        expect(coalesce).toBeTruthy();
        expect(coalesce.checked).toBe(false);
        coalesce.click();
        expect(spy.calls.length).toBe(1);
        expect(spy.calls[0].arguments[0]).toBe('coalesce');
        expect(spy.calls[0].arguments[1]).toBe(false);
    });
    it('hides GeoServer settings for QGIS layers', () => {
        ReactDOM.render(<Display
            element={{ type: 'wms', name: 'trees', serverType: ServerTypes.QGIS, infoFormats: ['text/html'] }}
            settings={{ options: {} }}
            isLocalizedLayerStylesEnabled/>, document.getElementById('container'));
        const container = document.getElementById('container');
        expect(container.querySelector('.ms-wms-cache-options')).toNotExist();
        expect(container.querySelector('input[value="cropToProjectionExtent"]')).toNotExist();
        expect(container.querySelector('input[data-qa="display-interactive-legend-option"]')).toNotExist();
        expect(container.querySelector('input[value="localizedLayerStyles"]')).toNotExist();
    });
    it('tests Display component for wms with format fetch', (done) => {
        const l = {
            name: 'layer00',
            title: 'Layer',
            visibility: true,
            storeIndex: 9,
            type: 'wms',
            url: 'some url'
        };
        const settings = {
            options: {opacity: 0.7}
        };
        mockAxios.onGet().reply(() => {
            return [200, GET_CAP_RESPONSE];
        });
        const handlers = {
            onChange: (prop, value) =>{
                try {
                    expect(prop).toBe("imageFormats");
                    expect(value).toBeTruthy();
                    expect(value[0]).toEqual("image/png");
                    done();
                } catch (e) {
                    done(e);
                }
            }
        };

        const comp = ReactDOM.render(<Display element={l} settings={settings} onChange={handlers.onChange}/>, document.getElementById("container"));
        expect(comp).toBeTruthy();
        const formatRefresh = ReactTestUtils.scryRenderedDOMComponentsWithClass( comp, "format-refresh" );
        ReactTestUtils.Simulate.click(formatRefresh[0]);
    });

    it('tests Display component for wms with format fetch on select open if the imageFormats options is empty', (done) => {
        const l = {
            name: 'layer00',
            title: 'Layer',
            visibility: true,
            storeIndex: 9,
            type: 'wms',
            url: 'some url'
        };
        const settings = {
            options: {opacity: 0.7}
        };
        mockAxios.onGet().reply(() => {
            return [200, GET_CAP_RESPONSE];
        });
        const handlers = {
            onChange: (prop, value) =>{
                try {
                    expect(prop).toBe("imageFormats");
                    expect(value).toBeTruthy();
                    expect(value[0]).toEqual("image/png");
                    done();
                } catch (e) {
                    done(e);
                }
            }
        };

        ReactDOM.render(<Display element={l} settings={settings} onChange={handlers.onChange}/>, document.getElementById("container"));
        const selectFormat = document.querySelector('.format-select .Select-input > input');
        expect(selectFormat).toBeTruthy();
        ReactTestUtils.act(() => {
            ReactTestUtils.Simulate.focus(selectFormat);
            ReactTestUtils.Simulate.keyDown(selectFormat, { key: 'ArrowDown', keyCode: 40 });
        });
    });

    it('tests Display component for wms with localized layer styles enabled', () => {
        const l = {
            name: 'layer00',
            title: 'Layer',
            visibility: true,
            storeIndex: 9,
            type: 'wms',
            url: 'fakeurl'
        };
        const settings = {
            options: {opacity: 0.7}
        };
        ReactDOM.render(<Display isLocalizedLayerStylesEnabled element={l} settings={settings}/>, document.getElementById("container"));
        const isLocalizedLayerStylesOption = document.querySelector('[data-qa="display-lacalized-layer-styles-option"]');
        expect(isLocalizedLayerStylesOption).toBeTruthy();
    });

    it('tests Display component renders crop to projection extent disabled by default', () => {
        const l = {
            name: 'layer00',
            title: 'Layer',
            visibility: true,
            storeIndex: 9,
            type: 'wms',
            url: 'fakeurl'
        };
        const settings = {
            options: { opacity: 0.7 }
        };

        ReactDOM.render(<Display element={l} settings={settings}/>, document.getElementById("container"));
        const cropToProjectionExtentInput = document.querySelector("input[value='cropToProjectionExtent']");
        expect(cropToProjectionExtentInput).toBeTruthy();
        expect(cropToProjectionExtentInput.checked).toBeFalsy();
        expect(cropToProjectionExtentInput.disabled).toBeFalsy();
    });

    it('tests Display component triggers crop to projection extent change', () => {
        const l = {
            name: 'layer00',
            title: 'Layer',
            visibility: true,
            storeIndex: 9,
            type: 'wms',
            url: 'fakeurl'
        };
        const settings = {
            options: { opacity: 0.7 }
        };
        const handlers = {
            onChange() {}
        };
        const spy = expect.spyOn(handlers, 'onChange');

        ReactDOM.render(<Display element={l} settings={settings} onChange={handlers.onChange}/>, document.getElementById("container"));
        const cropToProjectionExtentInput = document.querySelector("input[value='cropToProjectionExtent']");
        expect(cropToProjectionExtentInput).toBeTruthy();

        cropToProjectionExtentInput.checked = false;
        ReactTestUtils.Simulate.change(cropToProjectionExtentInput);
        expect(spy).toHaveBeenCalled();
        expect(spy.calls[0].arguments[0]).toBe('cropToProjectionExtent');
        expect(spy.calls[0].arguments[1]).toBe(false);
    });

    it('tests Display component disables crop to projection extent when singleTile is true', () => {
        const l = {
            name: 'layer00',
            title: 'Layer',
            visibility: true,
            storeIndex: 9,
            type: 'wms',
            singleTile: true,
            url: 'fakeurl'
        };
        const settings = {
            options: { opacity: 0.7 }
        };

        ReactDOM.render(<Display element={l} settings={settings}/>, document.getElementById("container"));
        const cropToProjectionExtentInput = document.querySelector("input[value='cropToProjectionExtent']");
        expect(cropToProjectionExtentInput).toBeTruthy();
        expect(cropToProjectionExtentInput.disabled).toBeTruthy();
    });

    it('tests Display component hides crop to projection extent in cesium mode', () => {
        const l = {
            name: 'layer00',
            title: 'Layer',
            visibility: true,
            storeIndex: 9,
            type: 'wms',
            url: 'fakeurl'
        };
        const settings = {
            options: { opacity: 0.7 }
        };

        ReactDOM.render(<Display element={l} settings={settings} isCesiumActive/>, document.getElementById("container"));
        const cropToProjectionExtentInput = document.querySelector("input[value='cropToProjectionExtent']");
        expect(cropToProjectionExtentInput).toBeFalsy();
    });

    it('tests Display component hides crop to projection extent for no vendor server type', () => {
        const l = {
            name: 'layer00',
            title: 'Layer',
            visibility: true,
            storeIndex: 9,
            type: 'wms',
            serverType: ServerTypes.NO_VENDOR,
            url: 'fakeurl'
        };
        const settings = {
            options: { opacity: 0.7 }
        };

        ReactDOM.render(<Display element={l} settings={settings}/>, document.getElementById("container"));
        const cropToProjectionExtentInput = document.querySelector("input[value='cropToProjectionExtent']");
        expect(cropToProjectionExtentInput).toBeFalsy();
    });


    it('tests Layer Properties Legend component for map viewer only', () => {
        const l = {
            name: 'layer00',
            title: 'Layer',
            visibility: true,
            storeIndex: 9,
            type: 'wms',
            url: 'fakeurl'
        };
        const settings = {
            options: {opacity: 1}
        };
        const handlers = {
            onChange() {}
        };
        const comp = ReactDOM.render(<Display element={l} settings={settings} onChange={handlers.onChange}/>, document.getElementById("container"));
        expect(comp).toBeTruthy();
        const labels = ReactTestUtils.scryRenderedDOMComponentsWithClass( comp, "control-label" );
        const legendWidth = document.querySelector(".legend-options input[name='legendWidth']");
        const legendHeight = document.querySelector(".legend-options input[name='legendHeight']");
        // Default legend values
        expect(legendWidth).toBeTruthy();
        expect(legendHeight).toBeTruthy();
        expect(labels.length).toBe(8);
        expect(labels[4].innerText).toBe("layerProperties.legendOptions.title");
        expect(labels[5].innerText).toBe("layerProperties.legendOptions.legendWidth");
        expect(labels[6].innerText).toBe("layerProperties.legendOptions.legendHeight");
        expect(labels[7].innerText).toBe("layerProperties.legendOptions.legendPreview");
    });
    it('tests Layer Properties Legend component for dashboard or geostory', () => {
        const l = {
            name: 'layer00',
            title: 'Layer',
            visibility: true,
            storeIndex: 9,
            type: 'wms',
            url: 'fakeurl'
        };
        const settings = {
            options: {opacity: 1}
        };
        const handlers = {
            onChange() {}
        };
        const comp = ReactDOM.render(<Display element={l} hideInteractiveLegendOption settings={settings} onChange={handlers.onChange}/>, document.getElementById("container"));
        expect(comp).toBeTruthy();
        const labels = ReactTestUtils.scryRenderedDOMComponentsWithClass( comp, "control-label" );
        const legendWidth = document.querySelector(".legend-options input[name='legendWidth']");
        const legendHeight = document.querySelector(".legend-options input[name='legendHeight']");
        // Default legend values
        expect(legendWidth).toBeTruthy();
        expect(legendHeight).toBeTruthy();
        expect(labels.length).toBe(8);
        expect(labels[4].innerText).toBe("layerProperties.legendOptions.title");
        expect(labels[5].innerText).toBe("layerProperties.legendOptions.legendWidth");
        expect(labels[6].innerText).toBe("layerProperties.legendOptions.legendHeight");
        expect(labels[7].innerText).toBe("layerProperties.legendOptions.legendPreview");
    });
    it('tests wms Layer Properties Legend component events', () => {
        const l = {
            name: 'layer00',
            title: 'Layer',
            visibility: true,
            storeIndex: 9,
            type: 'wms',
            url: 'fakeurl',
            legendOptions: {
                legendWidth: 15,
                legendHeight: 15
            },
            enableInteractiveLegend: false
        };
        const settings = {
            options: {
                opacity: 1
            }
        };
        const handlers = {
            onChange() {}
        };
        let spy = expect.spyOn(handlers, "onChange");
        const comp = ReactDOM.render(<Display element={l} settings={settings} onChange={handlers.onChange}/>, document.getElementById("container"));
        expect(comp).toBeTruthy();
        const legendPreview = ReactTestUtils.scryRenderedDOMComponentsWithClass( comp, "legend-preview" );
        expect(legendPreview).toBeTruthy();
        let interactiveLegendConfig = document.querySelector(".legend-options input[data-qa='display-interactive-legend-option']");
        let legendWidth = document.querySelector(".legend-options input[name='legendWidth']");
        let legendHeight = document.querySelector(".legend-options input[name='legendHeight']");
        expect(interactiveLegendConfig).toBeTruthy();
        expect(legendWidth).toBeTruthy();
        expect(legendHeight).toBeTruthy();
        const img = ReactTestUtils.scryRenderedDOMComponentsWithTag(comp, 'img');

        // Check value in img src
        let params = new URLSearchParams(img[0].src);
        expect(params.get("width")).toBe('15');
        expect(params.get("height")).toBe('15');

        // With valid values
        legendWidth.value = 20;
        ReactTestUtils.Simulate.change(legendWidth);
        expect(spy).toHaveBeenCalled();
        expect(spy.calls[0].arguments[0]).toEqual({ legendOptions: { legendWidth: 20, legendHeight: 15 } });

        legendHeight.value = 20;
        ReactTestUtils.Simulate.change(legendHeight);
        expect(spy).toHaveBeenCalled();
        expect(spy.calls[1].arguments[0]).toEqual({ legendOptions: { legendWidth: 20, legendHeight: 20 } });
        expect(spy.calls.length).toBe(2);

        // Check value in img src
        params = new URLSearchParams(img[0].src);
        expect(params.get("width")).toBe('20');
        expect(params.get("height")).toBe('20');

        // With Invalid values
        legendWidth.value = 1.2;
        ReactTestUtils.Simulate.change(legendWidth);
        expect(spy).toHaveBeenCalled();
        expect(spy.calls[2].arguments[0]).toEqual({ legendOptions: { legendWidth: 1, legendHeight: 20 } });
        legendHeight.value = 25.2;
        ReactTestUtils.Simulate.change(legendHeight);
        expect(spy).toHaveBeenCalled();
        expect(spy.calls[3].arguments[0]).toEqual({ legendOptions: { legendWidth: 1, legendHeight: 25 } });
        expect(spy.calls.length).toBe(4);

        // If either of the value is invalid, take default width and height
        params = new URLSearchParams(img[0].src);
        expect(params.get("width")).toBe('12');
        expect(params.get("height")).toBe('12');

        // change enableInteractiveLegend to enable interactive legend
        interactiveLegendConfig.checked = true;
        ReactTestUtils.Simulate.change(interactiveLegendConfig);
        expect(spy).toHaveBeenCalled();
        expect(spy.calls[4].arguments[0]).toEqual("enableInteractiveLegend");
        expect(spy.calls[4].arguments[1]).toEqual(true);
    });

    it("tests Layer Properties Legend component with values from layers", () => {
        const l = {
            name: 'layer00',
            title: 'Layer',
            visibility: true,
            storeIndex: 9,
            type: 'wms',
            url: 'fakeurl',
            legendOptions: {
                legendWidth: 20,
                legendHeight: 40
            }
        };
        const settings = {
            options: {
                opacity: 1
            }
        };
        const comp = ReactDOM.render(<Display element={l} settings={settings}/>, document.getElementById("container"));
        expect(comp).toBeTruthy();
        const legendWidth = document.querySelector(".legend-options input[name='legendWidth']");
        const legendHeight = document.querySelector(".legend-options input[name='legendHeight']");
        expect(legendWidth).toBeTruthy();
        expect(legendHeight).toBeTruthy();
        expect(legendWidth.value).toBe("20");
        expect(legendHeight.value).toBe("40");
    });
    it('tests wfs Layer Properties Legend component events', () => {
        const l = {
            name: 'layer00',
            title: 'Layer',
            visibility: true,
            storeIndex: 9,
            type: 'wfs',
            url: 'fakeurl',
            legendOptions: {
                legendWidth: 15,
                legendHeight: 15
            },
            enableInteractiveLegend: false
        };
        const settings = {
            options: {
                opacity: 1
            }
        };
        const handlers = {
            onChange() {}
        };
        let spy = expect.spyOn(handlers, "onChange");
        const comp = ReactDOM.render(<Display element={l} settings={settings} onChange={handlers.onChange}/>, document.getElementById("container"));
        expect(comp).toBeTruthy();
        const inputs = ReactTestUtils.scryRenderedDOMComponentsWithTag( comp, "input" );
        const legendPreview = ReactTestUtils.scryRenderedDOMComponentsWithClass( comp, "legend-preview" );
        expect(legendPreview).toBeTruthy();
        expect(inputs).toBeTruthy();
        expect(inputs.length).toBe(6);
        let interactiveLegendConfig = document.querySelector(".legend-options input[data-qa='display-interactive-legend-option']");
        // change enableInteractiveLegend to enable interactive legend
        interactiveLegendConfig.checked = true;
        ReactTestUtils.Simulate.change(interactiveLegendConfig);
        expect(spy).toHaveBeenCalled();
        expect(spy.calls[0].arguments[0]).toEqual("enableInteractiveLegend");
        expect(spy.calls[0].arguments[1]).toEqual(true);
    });
    it('tests vector Layer Properties Legend component events', () => {
        const l = {
            name: 'layer00',
            title: 'Layer',
            visibility: true,
            storeIndex: 9,
            type: 'vector',
            url: 'fakeurl',
            legendOptions: {
                legendWidth: 15,
                legendHeight: 15
            },
            enableInteractiveLegend: false
        };
        const settings = {
            options: {
                opacity: 1
            }
        };
        const handlers = {
            onChange() {}
        };
        let spy = expect.spyOn(handlers, "onChange");
        const comp = ReactDOM.render(<Display element={l} settings={settings} onChange={handlers.onChange}/>, document.getElementById("container"));
        expect(comp).toBeTruthy();
        const inputs = ReactTestUtils.scryRenderedDOMComponentsWithTag( comp, "input" );
        const legendPreview = ReactTestUtils.scryRenderedDOMComponentsWithClass( comp, "legend-preview" );
        expect(legendPreview).toBeTruthy();
        expect(inputs).toBeTruthy();
        expect(inputs.length).toBe(6);
        let interactiveLegendConfig = document.querySelector(".legend-options input[data-qa='display-interactive-legend-option']");
        // change enableInteractiveLegend to enable interactive legend
        interactiveLegendConfig.checked = true;
        ReactTestUtils.Simulate.change(interactiveLegendConfig);
        expect(spy).toHaveBeenCalled();
        expect(spy.calls[0].arguments[0]).toEqual("enableInteractiveLegend");
        expect(spy.calls[0].arguments[1]).toEqual(true);
    });
    it('tests default dynamic legend filter field with interactive legend active', () => {
        const l = {
            name: 'layer00',
            title: 'Layer',
            visibility: true,
            storeIndex: 9,
            type: 'wms',
            url: 'fakeurl',
            legendOptions: {
                legendWidth: 15,
                legendHeight: 15
            },
            enableInteractiveLegend: true
        };
        const settings = {
            options: {
                opacity: 1
            }
        };
        const handlers = {
            onChange() {}
        };
        const comp = ReactDOM.render(<Display element={l} settings={settings} onChange={handlers.onChange}/>, document.getElementById("container"));
        expect(comp).toBeTruthy();
        let enableDynamicLegend = document.querySelector(".legend-options input[data-qa='display-dynamic-legend-filter']");
        expect(enableDynamicLegend).toBeTruthy();
        expect(enableDynamicLegend.checked).toBeTruthy();
    });
    it('tests hide dynamic legend filter field with interactive legend and hide interactive option', () => {
        const l = {
            name: 'layer00',
            title: 'Layer',
            visibility: true,
            storeIndex: 9,
            type: 'wms',
            url: 'fakeurl',
            legendOptions: {
                legendWidth: 15,
                legendHeight: 15
            },
            enableInteractiveLegend: true
        };
        const settings = {
            options: {
                opacity: 1
            }
        };
        const handlers = {
            onChange() {}
        };
        const comp = ReactDOM.render(<Display hideInteractiveLegendOption element={l} settings={settings} onChange={handlers.onChange}/>, document.getElementById("container"));
        expect(comp).toBeTruthy();
        let enableDynamicLegend = document.querySelector(".legend-options input[data-qa='display-dynamic-legend-filter']");
        let enableInteractiveLegend = document.querySelector(".legend-options input[data-qa='display-interactive-legend-option']");
        expect(enableDynamicLegend).toBeFalsy();
        expect(enableInteractiveLegend).toBeFalsy();
    });
    it('tests legend filter by viewport field', () => {
        const l = {
            name: 'layer00',
            title: 'Layer',
            visibility: true,
            storeIndex: 9,
            type: 'wms',
            url: 'fakeurl',
            legendOptions: {
                legendWidth: 15,
                legendHeight: 15
            },
            enableInteractiveLegend: false
        };
        const settings = {
            options: {
                opacity: 1
            }
        };
        const handlers = {
            onChange() {}
        };
        let spy = expect.spyOn(handlers, "onChange");
        const comp = ReactDOM.render(<Display element={l} settings={settings} onChange={handlers.onChange}/>, document.getElementById("container"));
        expect(comp).toBeTruthy();
        let enableDynamicLegend = document.querySelector(".legend-options input[data-qa='display-dynamic-legend-filter']");
        expect(enableDynamicLegend).toBeTruthy();
        expect(enableDynamicLegend.checked).toBeFalsy();
        enableDynamicLegend.checked = true;
        ReactTestUtils.Simulate.change(enableDynamicLegend);
        expect(spy).toHaveBeenCalled();
        expect(spy.calls[0].arguments[0]).toEqual("enableDynamicLegend");
        expect(spy.calls[0].arguments[1]).toEqual(true);
    });

    it('tests arcgis Layer Properties Legend component', () => {
        const l = {
            name: 'arcgisLayer',
            title: 'ArcGIS Layer',
            visibility: true,
            storeIndex: 9,
            type: 'arcgis',
            url: '/rest/services/MapServer'
        };
        const settings = {
            options: {
                opacity: 1
            }
        };
        const handlers = {
            onChange() { }
        };
        let spy = expect.spyOn(handlers, "onChange");

        const comp = ReactDOM.render(
            <Display element={l} settings={settings} onChange={handlers.onChange} />,
            document.getElementById("container")
        );

        expect(comp).toBeTruthy();

        const legendOptions = document.querySelector('.legend-options');

        expect(legendOptions).toBeTruthy();

        const dynamicLegendCheckbox = document.querySelector(".legend-options input[data-qa='display-dynamic-legend-filter']");
        expect(dynamicLegendCheckbox).toBeTruthy();
        expect(dynamicLegendCheckbox.checked).toBeFalsy();

        dynamicLegendCheckbox.checked = true;
        ReactTestUtils.Simulate.change(dynamicLegendCheckbox);

        expect(spy).toHaveBeenCalled();
        expect(spy.calls[0].arguments[0]).toEqual("enableDynamicLegend");
        expect(spy.calls[0].arguments[1]).toEqual(true);
    });
    it('tests ncWMS TimeSeries mode dropdown for wms layers', () => {
        const plainLayer = {
            name: 'layer00',
            title: 'Layer',
            visibility: true,
            storeIndex: 9,
            type: 'wms',
            url: 'fakeurl'
        };
        ReactDOM.render(<Display element={plainLayer} settings={{ options: {} }} onChange={() => {}}/>, document.getElementById("container"));
        expect(document.getElementById("container").querySelector('.ms-ncwms-timeseries-select')).toBeFalsy();

        const l = {
            ...plainLayer,
            dimensions: [{ name: 'time', values: ['2024-01-01T00:00:00Z'] }]
        };
        const handlers = {
            onChange() {}
        };
        const spy = expect.spyOn(handlers, "onChange");
        const comp = ReactDOM.render(<Display element={l} settings={{ options: {} }} onChange={handlers.onChange}/>, document.getElementById("container"));
        const container = document.getElementById("container");
        const selectEl = container.querySelector('.ms-ncwms-timeseries-select');
        expect(selectEl).toBeTruthy();
        const selects = ReactTestUtils.scryRenderedComponentsWithType(comp, Select);
        const timeSeriesSelect = selects.find(s => s.props.inputProps?.id === 'ms-ncwms-timeseries-type');
        expect(timeSeriesSelect).toBeTruthy();
        timeSeriesSelect.props.onChange({ value: 'enabled' });
        expect(spy.calls[0].arguments).toEqual(['ncwms', { mode: 'enabled' }]);
        timeSeriesSelect.props.onChange({ value: 'disabled' });
        expect(spy.calls[1].arguments).toEqual(['ncwms', { mode: 'disabled' }]);
        timeSeriesSelect.props.onChange({ value: 'auto' });
        expect(spy.calls[2].arguments).toEqual(['ncwms', undefined]);
    });
});

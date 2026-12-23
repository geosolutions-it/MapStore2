/*
 * Copyright 2025, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import expect from 'expect';
import React from 'react';
import ReactDOM from 'react-dom';
import FilterDataTab from '../FilterDataTab/index';
import { DATA_SOURCE_TYPES, USER_DEFINED_TYPES } from '../FilterDataTab/constants';

describe('FilterDataTab component', () => {
    beforeEach((done) => {
        document.body.innerHTML = '<div id="container"></div>';
        setTimeout(done);
    });

    afterEach((done) => {
        ReactDOM.unmountComponentAtNode(document.getElementById("container"));
        document.body.innerHTML = '';
        setTimeout(done);
    });

    it('should render with defaults and have correct number of input groups', () => {
        ReactDOM.render(
            <FilterDataTab
                data={{
                    data: {
                        dataSource: DATA_SOURCE_TYPES.FEATURES,
                        valuesFrom: 'grouped',
                        filterComposition: 'AND'
                    }
                }}
                onChange={() => {}}
                onOpenLayerSelector={() => {}}
                onEditorChange={() => {}}
            />,
            document.getElementById("container")
        );
        const container = document.getElementById('container');
        const el = container.querySelector('.ms-filter-wizard-data-tab');
        expect(el).toExist();

        // Check number of input groups
        const inputGroups = container.querySelectorAll('.input-group');
        expect(inputGroups.length).toBe(8);
    });

    it('does not render a per-filter description field', () => {
        ReactDOM.render(
            <FilterDataTab
                data={{
                    data: {
                        dataSource: DATA_SOURCE_TYPES.FEATURES,
                        valuesFrom: 'grouped',
                        filterComposition: 'AND'
                    }
                }}
                onChange={() => {}}
                onOpenLayerSelector={() => {}}
                onEditorChange={() => {}}
            />,
            document.getElementById('container')
        );
        const container = document.getElementById('container');
        expect(container.querySelector('textarea')).toNotExist();
    });

    it('passes globalWidgetMode through to LayerSelectorField so the field is editable', () => {
        ReactDOM.render(
            <FilterDataTab
                data={{
                    data: {
                        dataSource: DATA_SOURCE_TYPES.FEATURES,
                        valuesFrom: 'grouped',
                        filterComposition: 'AND',
                        layer: { name: 'L', title: 'L', search: { url: 'http://example/wfs' } }
                    }
                }}
                onChange={() => {}}
                onOpenLayerSelector={() => {}}
                onEditorChange={() => {}}
                globalWidgetMode
            />,
            document.getElementById('container')
        );
        const container = document.getElementById('container');
        const layerInput = container.querySelector('input.form-control[readonly]');
        expect(layerInput).toBeTruthy();
        // when globalWidgetMode is true the input must NOT be disabled
        expect(layerInput.disabled).toBeFalsy();
    });

    it('offers the filter of the layer to a continuous interval, not to the user defined lists', () => {
        const layer = { name: 'gs:us_states', title: 'States', type: 'wms', url: '/geoserver/wms' };
        const hasLayerFilter = (userDefinedType) => {
            ReactDOM.render(
                <FilterDataTab
                    data={{ data: { dataSource: DATA_SOURCE_TYPES.USER_DEFINED, userDefinedType, layer, valueAttributeType: 'number' } }}
                    onChange={() => {}}
                    onOpenLayerSelector={() => {}}
                    onEditorChange={() => {}}
                />,
                document.getElementById('container')
            );
            return document.querySelectorAll('#container .input-group-btn .glyphicon-filter').length === 1;
        };
        expect(hasLayerFilter(USER_DEFINED_TYPES.CONTINUOUS_INTERVAL)).toBe(true);
        expect(hasLayerFilter(USER_DEFINED_TYPES.FILTER_LIST)).toBe(false);
    });

    it('shows attribute and limits of a continuous interval, without the step and the list of user defined items', () => {
        const interval = {
            dataSource: DATA_SOURCE_TYPES.USER_DEFINED,
            userDefinedType: USER_DEFINED_TYPES.CONTINUOUS_INTERVAL,
            valueAttributeType: 'number',
            range: { bounds: 'manual', min: 1, max: 9 }
        };
        ReactDOM.render(
            <FilterDataTab data={{ data: interval }} onChange={() => {}} onOpenLayerSelector={() => {}} onEditorChange={() => {}} />,
            document.getElementById('container')
        );
        const container = document.getElementById('container');
        const bounds = container.querySelectorAll('.ms-filter-range-bounds-inputs input.intl-numeric');
        expect([...bounds].map(input => input.value)).toEqual(['1', '9']);
        expect(container.querySelectorAll('.ms-filter-datagrid-header').length).toBe(0);
        const labels = [...container.querySelectorAll('.control-label')].map(label => label.textContent);
        const count = (msgId) => labels.filter(label => label.indexOf(msgId) === 0).length;
        // the step is an option of the layout
        expect(count('widgets.filterWidget.rangeStep')).toBe(0);
        expect(count('widgets.filterWidget.noSelectionMode')).toBe(0);
        expect(count('widgets.filterWidget.filterComposition')).toBe(0);
    });

    it('shows the list of user defined items for a filter list, without limits and step', () => {
        const filterList = { dataSource: DATA_SOURCE_TYPES.USER_DEFINED, userDefinedType: USER_DEFINED_TYPES.FILTER_LIST };
        ReactDOM.render(
            <FilterDataTab data={{ data: filterList }} onChange={() => {}} onOpenLayerSelector={() => {}} onEditorChange={() => {}} />,
            document.getElementById('container')
        );
        const container = document.getElementById('container');
        expect(container.querySelectorAll('.ms-filter-range-bounds-inputs').length).toBe(0);
        expect(container.querySelectorAll('.ms-filter-datagrid-header').length).toBe(1);
        const labels = [...container.querySelectorAll('.control-label')].map(label => label.textContent);
        const count = (msgId) => labels.filter(label => label.indexOf(msgId) === 0).length;
        expect(count('widgets.filterWidget.rangeStep')).toBe(0);
        expect(count('widgets.filterWidget.noSelectionMode')).toBe(1);
        expect(count('widgets.filterWidget.filterComposition')).toBe(1);
    });
});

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
import { Simulate } from 'react-dom/test-utils';
import FilterLayoutTab from '../FilterLayoutTab';

describe('FilterLayoutTab component', () => {
    beforeEach((done) => {
        document.body.innerHTML = '<div id="container"></div>';
        setTimeout(done);
    });

    afterEach((done) => {
        ReactDOM.unmountComponentAtNode(document.getElementById("container"));
        document.body.innerHTML = '';
        setTimeout(done);
    });

    it('should render with defaults', () => {
        ReactDOM.render(<FilterLayoutTab />, document.getElementById("container"));
        const container = document.getElementById('container');
        const el = container.querySelector('.ms-filter-wizard-layout-tab');
        expect(el).toExist();
    });

    it('should call onChange when input changes', (done) => {
        ReactDOM.render(<FilterLayoutTab
            data={{ layout: {} }}
            onChange={(key, value) => {
                expect(key).toBe('layout.label');
                expect(value).toBe('Test Label');
                done();
            }}
        />, document.getElementById("container"));

        const container = document.getElementById('container');

        // Check there are 4 input groups before title click
        const itemInputs = container.querySelectorAll('.input-group');
        expect(itemInputs.length).toBe(4);

        // Find title inside panel-heading (1st) and find span
        const titlePanelHeader = container.querySelector('.ms-filter-title-panel .panel-heading');
        const titleSpan = titlePanelHeader.querySelector('span');
        expect(titleSpan).toExist();

        const titleToggle = titlePanelHeader.querySelector('.accordion-title');
        expect(titleToggle).toExist();
        Simulate.click(titleToggle);

        const titlePanel = container.querySelector('.ms-filter-title-panel');
        const titleInputs = titlePanel.querySelectorAll('.input-group');
        expect(titleInputs.length).toBe(7);

        const labelInput = container.querySelector('input[type="text"][placeholder*="label"]');
        expect(labelInput).toExist();
        labelInput.value = 'Test Label';
        Simulate.change(labelInput);
    });

    it('toggles layout.defaultExpanded via the new Items panel checkbox', (done) => {
        ReactDOM.render(<FilterLayoutTab
            data={{ layout: { defaultExpanded: true } }}
            onChange={(key, value) => {
                if (key === 'layout.defaultExpanded') {
                    expect(value).toBe(false);
                    done();
                }
            }}
        />, document.getElementById('container'));
        const container = document.getElementById('container');
        const checkboxes = container.querySelectorAll('input[type="checkbox"]');
        expect(checkboxes.length).toBeGreaterThanOrEqualTo(4);
        const formGroups = Array.from(container.querySelectorAll('.form-group-flex'));
        const target = formGroups.find(g => /defaultExpanded/.test(g.innerHTML));
        expect(target).toExist();
        const cb = target.querySelector('input[type="checkbox"]');
        expect(cb).toExist();
        Simulate.change(cb);
    });

    it('should include slider in the variant options when selection mode is single', () => {
        ReactDOM.render(
            <FilterLayoutTab
                data={{
                    layout: {
                        selectionMode: 'single'
                    }
                }}
            />,
            document.getElementById("container")
        );

        const container = document.getElementById('container');
        const variantControl = container.querySelector('.ms-filter-items-panel .Select-control');
        expect(variantControl).toExist();
        Simulate.keyDown(variantControl, { keyCode: 40 });

        const options = container.querySelectorAll('.Select-option');
        const sliderOption = Array.from(options).find(option => option.textContent.trim() === 'Slider');
        expect(sliderOption).toExist();
    });

    it('should not include slider in the variant options when selection mode is multiple', () => {
        ReactDOM.render(
            <FilterLayoutTab
                data={{
                    layout: {
                        selectionMode: 'multiple'
                    }
                }}
            />,
            document.getElementById("container")
        );

        const container = document.getElementById('container');
        const variantControl = container.querySelector('.ms-filter-items-panel .Select-control');
        expect(variantControl).toExist();
        Simulate.keyDown(variantControl, { keyCode: 40 });

        const options = container.querySelectorAll('.Select-option');
        const sliderOption = Array.from(options).find(option => option.textContent.trim() === 'Slider');
        expect(sliderOption).toNotExist();
    });

    it('should hide direction control when variant is slider', () => {
        ReactDOM.render(
            <FilterLayoutTab
                data={{
                    layout: {
                        variant: 'slider',
                        selectionMode: 'single'
                    }
                }}
            />,
            document.getElementById("container")
        );

        const container = document.getElementById('container');
        expect(container.querySelector('.ms-filter-direction-form-group')).toNotExist();
    });

    it('should prevent typing negative max height values without changing existing negative values', () => {
        const changes = [];
        ReactDOM.render(
            <FilterLayoutTab
                data={{
                    layout: {
                        maxHeight: -10
                    }
                }}
                onChange={(key, value) => changes.push({ key, value })}
            />,
            document.getElementById("container")
        );

        const container = document.getElementById('container');
        const maxHeightInput = container.querySelector('.ms-filter-layout-max-height');
        expect(maxHeightInput).toExist();
        expect(maxHeightInput.min).toBe('0');
        expect(maxHeightInput.value).toBe('-10');

        let defaultPrevented = false;
        Simulate.keyDown(maxHeightInput, {
            key: '-',
            preventDefault: () => {
                defaultPrevented = true;
            }
        });
        expect(defaultPrevented).toBe(true);

        defaultPrevented = false;
        Simulate.paste(maxHeightInput, {
            clipboardData: {
                getData: () => '-20'
            },
            preventDefault: () => {
                defaultPrevented = true;
            }
        });
        expect(defaultPrevented).toBe(true);

        maxHeightInput.value = '-20';
        Simulate.change(maxHeightInput);
        expect(changes.length).toBe(0);

        maxHeightInput.value = '20';
        Simulate.change(maxHeightInput);
        expect(changes).toEqual([{ key: 'layout.maxHeight', value: 20 }]);
    });

    it('should call onChange when tick angle changes', (done) => {
        ReactDOM.render(
            <FilterLayoutTab
                data={{
                    layout: {
                        variant: 'slider',
                        selectionMode: 'single',
                        showTicks: true,
                        tickAngle: 90
                    }
                }}
                onChange={(key, value) => {
                    expect(key).toBe('layout.tickAngle');
                    expect(value).toBe(45);
                    done();
                }}
            />,
            document.getElementById("container")
        );

        const container = document.getElementById('container');
        const tickAngleControl = container.querySelector('.ms-filter-tick-angle-control');
        expect(tickAngleControl).toExist();

        const tickAngleInput = container.querySelector('.ms-filter-tick-angle-range');
        expect(tickAngleInput).toExist();
        expect(tickAngleInput.min).toBe('-90');
        expect(tickAngleInput.max).toBe('90');
        const tickAngleNumberInput = container.querySelector('.ms-filter-tick-angle-number');
        expect(tickAngleNumberInput).toExist();
        expect(tickAngleNumberInput.min).toBe('-90');
        expect(tickAngleNumberInput.max).toBe('90');
        expect(tickAngleNumberInput.value).toBe('90');
        tickAngleInput.value = '45';
        Simulate.change(tickAngleInput);
    });

    it('should call onChange when tick angle number input changes', (done) => {
        ReactDOM.render(
            <FilterLayoutTab
                data={{
                    layout: {
                        variant: 'slider',
                        selectionMode: 'single',
                        showTicks: true,
                        tickAngle: -90
                    }
                }}
                onChange={(key, value) => {
                    expect(key).toBe('layout.tickAngle');
                    expect(value).toBe(45);
                    done();
                }}
            />,
            document.getElementById("container")
        );

        const container = document.getElementById('container');
        const tickAngleControl = container.querySelector('.ms-filter-tick-angle-control');
        expect(tickAngleControl).toExist();

        const tickAngleNumberInput = container.querySelector('.ms-filter-tick-angle-number');
        expect(tickAngleNumberInput).toExist();
        tickAngleNumberInput.value = '45';
        Simulate.change(tickAngleNumberInput);
    });

    it('should hide tick labels autofill button when tick values are empty', () => {
        ReactDOM.render(
            <FilterLayoutTab
                data={{
                    layout: {
                        variant: 'slider',
                        selectionMode: 'single',
                        showTicks: true,
                        tickValues: '   '
                    }
                }}
            />,
            document.getElementById("container")
        );

        const container = document.getElementById('container');
        expect(container.querySelector('.ms-filter-slider-fill-tick-labels-btn')).toNotExist();
    });

    it('should fill tick labels from matching tick values', (done) => {
        ReactDOM.render(
            <FilterLayoutTab
                data={{
                    layout: {
                        variant: 'slider',
                        selectionMode: 'single',
                        showTicks: true,
                        tickValues: '1, 3, 999'
                    }
                }}
                selectableItems={[
                    { id: '1', label: 'One' },
                    { id: '3', label: 'Three' }
                ]}
                onChange={(key, value) => {
                    expect(key).toBe('layout.tickLabels');
                    expect(value).toBe('One, Three, ');
                    done();
                }}
            />,
            document.getElementById("container")
        );

        const container = document.getElementById('container');
        const fillTickLabelsButton = container.querySelector('.ms-filter-slider-fill-tick-labels-btn');
        expect(fillTickLabelsButton).toExist();
        Simulate.click(fillTickLabelsButton);
    });

    it('should call onChange when toggling layout.showConnectedLayers', (done) => {
        ReactDOM.render(<FilterLayoutTab
            data={{ layout: { showConnectedLayers: true } }}
            onChange={(key, value) => {
                if (key === 'layout.showConnectedLayers') {
                    expect(value).toBe(false);
                    done();
                }
            }}
        />, document.getElementById('container'));
        const container = document.getElementById('container');
        const formGroups = Array.from(container.querySelectorAll('.form-group-flex'));
        const target = formGroups.find(g => /showConnectedLayers/.test(g.innerHTML));
        expect(target).toExist();
        const input = target.querySelector('input[type="checkbox"]');
        expect(input).toExist();
        Simulate.change(input);
    });

    describe('continuous interval', () => {
        const interval = (layout = {}) => ({
            id: 'f1',
            data: { dataSource: 'userDefined', userDefinedType: 'continuousInterval', valueAttribute: 'pm10', valueAttributeType: 'number' },
            layout: { variant: 'fields', selectionMode: 'range', ...layout }
        });
        const getLabels = (container) => [...container.querySelectorAll('.ms-filter-items-panel .control-label')].map(label => label.textContent.trim());
        const openSelect = (container, index) => {
            Simulate.keyDown(container.querySelectorAll('.ms-filter-items-panel .Select-control')[index], { keyCode: 40 });
            return [...container.querySelectorAll('.Select-option')].map(option => option.textContent.trim());
        };

        it('keeps both ends and the forced selection while a dimension is connected', () => {
            const dimension = { plugged: true, targetType: 'applyDimension', source: { nodePath: 'widgets[w1].filters[f1]' }, target: { nodePath: 'map.layers[l1].params.time' } };
            const isForceLocked = () => document.querySelector('#container .ms-filter-items-panel input[type="checkbox"][disabled]') !== null;
            ReactDOM.render(<FilterLayoutTab data={interval({ forceSelection: true })} interactions={[dimension]} />, document.getElementById("container"));
            const explains = () => document.getElementById('container').textContent.indexOf('widgets.filterWidget.applyDimensionClosedIntervalLocked') >= 0;
            expect(isForceLocked()).toBe(true);
            expect(explains()).toBe(true);
            ReactDOM.render(<FilterLayoutTab data={interval({ forceSelection: true })} interactions={[]} />, document.getElementById("container"));
            expect(isForceLocked()).toBe(false);
            expect(explains()).toBe(false);
        });

        describe('step', () => {
            const dates = (type, layout) => ({ ...interval(layout), data: { ...interval().data, valueAttributeType: type } });
            const hasStep = () => getLabels(document.getElementById('container')).filter(label => label === 'widgets.filterWidget.rangeStep').length === 1;
            const render = (data, onChange) => ReactDOM.render(<FilterLayoutTab data={data} onChange={onChange} />, document.getElementById("container"));
            it('is offered for the slider and for the number fields, not for the date fields', () => {
                render(interval({ variant: 'slider' }));
                expect(hasStep()).toBe(true);
                render(interval({ variant: 'fields' }));
                expect(hasStep()).toBe(true);
                render(dates('date', { variant: 'slider' }));
                expect(hasStep()).toBe(true);
                render(dates('date', { variant: 'fields' }));
                expect(hasStep()).toBe(false);
            });
            it('saves the number step in the layout', () => {
                const actions = { onChange: () => {} };
                const spy = expect.spyOn(actions, 'onChange');
                render(interval({ variant: 'slider', step: 5 }), actions.onChange);
                const input = document.querySelector('#container .ms-filter-items-panel input[type="number"][placeholder="widgets.filterWidget.rangeStepAuto"]');
                expect(input.value).toBe('5');
                Simulate.change(input, { target: { value: '0.5' } });
                Simulate.change(input, { target: { value: '' } });
                expect(spy.calls.map(call => call.arguments)).toEqual([['layout.step', 0.5], ['layout.step', undefined]]);
            });
        });

        it('offers only fields and slider as variants', () => {
            ReactDOM.render(<FilterLayoutTab data={interval()} />, document.getElementById("container"));
            const container = document.getElementById('container');
            expect(openSelect(container, 0)).toEqual(['widgets.filterWidget.rangeFields', 'Slider']);
        });

        it('shows the ends and keeps the range selection mode, without the direction of a list', () => {
            ReactDOM.render(<FilterLayoutTab data={interval()} />, document.getElementById("container"));
            const container = document.getElementById('container');
            const labels = getLabels(container);
            expect(labels.filter(label => label === 'widgets.filterWidget.rangeEnds').length).toBe(1);
            expect(labels.filter(label => label === 'widgets.filterWidget.direction').length).toBe(0);
            const selects = container.querySelectorAll('.ms-filter-items-panel .Select');
            expect(selects[1].className.indexOf('is-disabled') >= 0).toBe(true);
            expect(selects[1].textContent).toBe('widgets.filterWidget.rangeSelection');
        });

        it('shows the tick options of the slider, without the tick values of a list', () => {
            ReactDOM.render(<FilterLayoutTab data={interval({ variant: 'slider' })} />, document.getElementById("container"));
            const labels = getLabels(document.getElementById('container')).join('|');
            expect(labels.indexOf('widgets.filterWidget.showTicks') >= 0).toBe(true);
            expect(labels.indexOf('widgets.filterWidget.tickAngle') >= 0).toBe(true);
            expect(labels.indexOf('widgets.filterWidget.tickValues') >= 0).toBe(false);
            expect(labels.indexOf('widgets.filterWidget.tickLabels') >= 0).toBe(false);
        });

        it('does not show the ends for a list filter', () => {
            ReactDOM.render(<FilterLayoutTab data={{ layout: { variant: 'slider', selectionMode: 'range' } }} />, document.getElementById("container"));
            const labels = getLabels(document.getElementById('container'));
            expect(labels.filter(label => label === 'widgets.filterWidget.rangeEnds').length).toBe(0);
        });
    });
});

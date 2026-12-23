/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */
import React from 'react';
import ReactDOM from 'react-dom';
import { Simulate, act } from 'react-dom/test-utils';
import expect from 'expect';
import FilterRange from '../FilterRange';
import { RANGE_VARIANTS, RANGE_ENDS } from '../../../../../../utils/FilterRangeUtils';

const numberFilter = (layout = {}, range = {}) => ({
    id: 'f1',
    data: { dataSource: 'userDefined', userDefinedType: 'continuousInterval', valueAttribute: 'pm10', valueAttributeType: 'number', range },
    layout: { variant: RANGE_VARIANTS.FIELDS, step: 10, ...layout }
});
const getInputs = () => document.querySelectorAll('.ms-filter-range-fields input.intl-numeric');
const typeAndLeave = (input, value) => {
    Simulate.change(input, { target: { value } });
    Simulate.blur(input);
};

describe('FilterRange', () => {
    beforeEach((done) => {
        document.body.innerHTML = '<div id="container"></div>';
        setTimeout(done);
    });
    afterEach((done) => {
        ReactDOM.unmountComponentAtNode(document.getElementById("container"));
        document.body.innerHTML = '';
        setTimeout(done);
    });
    it('shows the fields without bounds, and a message in place of the slider', () => {
        ReactDOM.render(<FilterRange filterData={numberFilter()} bounds={{ min: null, max: null }} />, document.getElementById("container"));
        expect(getInputs().length).toBe(2);
        expect(document.querySelectorAll('.ms-filter-range-empty').length).toBe(0);
        ReactDOM.render(<FilterRange filterData={numberFilter({ variant: RANGE_VARIANTS.SLIDER })} bounds={{ min: null, max: null }} />, document.getElementById("container"));
        expect(document.querySelector('.ms-filter-range-empty').textContent).toBe('widgets.filterWidget.rangeNoBounds');
        expect(document.querySelectorAll('.ms-filter-range-slider').length).toBe(0);
    });
    it('commits a number field as typed, also between two steps and outside the bounds of the layer', () => {
        const actions = { onSelectionChange: () => {} };
        const spy = expect.spyOn(actions, 'onSelectionChange');
        ReactDOM.render(<FilterRange filterData={numberFilter()} bounds={{ min: 0, max: 100 }} onSelectionChange={actions.onSelectionChange} />, document.getElementById("container"));
        const inputs = getInputs();
        expect(inputs.length).toBe(2);
        typeAndLeave(inputs[0], '23.5');
        typeAndLeave(inputs[1], '250');
        expect(spy.calls.length).toBe(2);
        expect(spy.calls[0].arguments[0]).toEqual([{ start: 23.5, end: null }]);
        expect(spy.calls[1].arguments[0]).toEqual([{ start: null, end: 250 }]);
    });
    it('uses the step for the arrows of the number fields, without changing a typed value', () => {
        const actions = { onSelectionChange: () => {} };
        const spy = expect.spyOn(actions, 'onSelectionChange');
        ReactDOM.render(<FilterRange filterData={numberFilter({ step: 0.5 })} bounds={{ min: 0, max: 100 }} onSelectionChange={actions.onSelectionChange} />, document.getElementById("container"));
        typeAndLeave(getInputs()[0], '23.2');
        expect(spy.calls[0].arguments[0]).toEqual([{ start: 23.2, end: null }]);
        ReactDOM.render(<FilterRange filterData={numberFilter({ step: 0.5 })} bounds={{ min: 0, max: 100 }} selections={[{ start: 23.2, end: null }]} onSelectionChange={actions.onSelectionChange} />, document.getElementById("container"));
        const ARROW_UP = 38;
        Simulate.keyDown(getInputs()[0], { keyCode: ARROW_UP });
        Simulate.blur(getInputs()[0]);
        expect(spy.calls[1].arguments[0]).toEqual([{ start: 23.7, end: null }]);
    });
    it('drops a typed value outside the limits set by the author and shows the previous one', () => {
        const actions = { onSelectionChange: () => {} };
        const spy = expect.spyOn(actions, 'onSelectionChange');
        const filter = numberFilter({}, { bounds: 'manual', min: 10, max: 90 });
        ReactDOM.render(<FilterRange filterData={filter} bounds={{ min: 10, max: 90 }} onSelectionChange={actions.onSelectionChange} />, document.getElementById("container"));
        const inputs = getInputs();
        typeAndLeave(inputs[0], '3');
        expect(inputs[0].value).toBe('');
        typeAndLeave(inputs[1], '250');
        expect(inputs[1].value).toBe('');
        typeAndLeave(inputs[1], '42.5');
        expect(spy.calls.map(call => call.arguments[0])).toEqual([
            [{ start: null, end: 42.5 }]
        ]);
    });
    it('leaves open the side without a limit set by the author', () => {
        const actions = { onSelectionChange: () => {} };
        const spy = expect.spyOn(actions, 'onSelectionChange');
        const filter = numberFilter({}, { bounds: 'manual', min: 10 });
        // the maximum comes from the layer: it is a hint, not enforced
        ReactDOM.render(<FilterRange filterData={filter} bounds={{ min: 10, max: 90 }} onSelectionChange={actions.onSelectionChange} />, document.getElementById("container"));
        const inputs = getInputs();
        expect([...inputs].map(input => input.getAttribute('placeholder'))).toEqual(['10', '90']);
        typeAndLeave(inputs[1], '250');
        typeAndLeave(inputs[0], '3');
        expect(spy.calls.map(call => call.arguments[0])).toEqual([
            [{ start: null, end: 250 }]
        ]);
    });
    it('marks a field while its value is outside the bounds set by the author', () => {
        const marked = () => document.querySelectorAll('.ms-filter-range-input.has-error').length;
        const filter = numberFilter({}, { bounds: 'manual', min: 10, max: 90 });
        ReactDOM.render(<FilterRange filterData={filter} bounds={{ min: 10, max: 90 }} />, document.getElementById("container"));
        const inputs = getInputs();
        expect(marked()).toBe(0);
        Simulate.change(inputs[0], { target: { value: '3' } });
        expect(marked()).toBe(1);
        Simulate.change(inputs[0], { target: { value: '30' } });
        expect(marked()).toBe(0);
        Simulate.change(inputs[1], { target: { value: '250' } });
        expect(marked()).toBe(1);
    });
    it('does not mark a value outside the bounds read from the layer', () => {
        ReactDOM.render(<FilterRange filterData={numberFilter()} bounds={{ min: 10, max: 90 }} />, document.getElementById("container"));
        Simulate.change(getInputs()[0], { target: { value: '3' } });
        expect(document.querySelectorAll('.ms-filter-range-input.has-error').length).toBe(0);
    });
    it('clears an end when its field is emptied, and leaves the field empty', () => {
        const actions = { onSelectionChange: () => {} };
        const spy = expect.spyOn(actions, 'onSelectionChange');
        const render = (selections) => ReactDOM.render(<FilterRange filterData={numberFilter()} bounds={{ min: 0, max: 100 }} selections={selections} onSelectionChange={actions.onSelectionChange} />, document.getElementById("container"));
        render([{ start: 10, end: 40 }]);
        typeAndLeave(getInputs()[0], '');
        expect(spy.calls.length).toBe(1);
        expect(spy.calls[0].arguments[0]).toEqual([{ start: null, end: 40 }]);
        render([{ start: null, end: 40 }]);
        expect([...getInputs()].map(input => input.value)).toEqual(['', '40']);
    });
    it('does not accept an end before the start, nor a start after the end', () => {
        const actions = { onSelectionChange: () => {} };
        const spy = expect.spyOn(actions, 'onSelectionChange');
        const marked = () => document.querySelectorAll('.ms-filter-range-input.has-error').length;
        ReactDOM.render(<FilterRange filterData={numberFilter()} bounds={{ min: 0, max: 100 }} selections={[{ start: 50, end: 80 }]} onSelectionChange={actions.onSelectionChange} />, document.getElementById("container"));
        const inputs = getInputs();
        Simulate.change(inputs[1], { target: { value: '30' } });
        expect(marked()).toBe(1);
        typeAndLeave(inputs[1], '30');
        expect(inputs[1].value).toBe('80');
        expect(marked()).toBe(0);
        typeAndLeave(inputs[0], '95');
        expect(inputs[0].value).toBe('50');
        expect(spy.calls.length).toBe(0);
        typeAndLeave(inputs[1], '70');
        expect(spy.calls.map(call => call.arguments[0])).toEqual([[{ start: 50, end: 70 }]]);
    });
    it('shows only the end field when only the end is offered', () => {
        ReactDOM.render(<FilterRange filterData={numberFilter({ rangeEnds: RANGE_ENDS.MAX })} bounds={{ min: 0, max: 100 }} selections={[{ start: null, end: 40 }]} />, document.getElementById("container"));
        const inputs = getInputs();
        expect(inputs.length).toBe(1);
        expect(inputs[0].value).toBe('40');
    });
    it('with force selection marks an emptied field and restores its value on blur', () => {
        const actions = { onSelectionChange: () => {} };
        const spy = expect.spyOn(actions, 'onSelectionChange');
        ReactDOM.render(<FilterRange filterData={numberFilter({ forceSelection: true })} bounds={{ min: 0, max: 100 }} selections={[{ start: 10, end: 40 }]} onSelectionChange={actions.onSelectionChange} />, document.getElementById("container"));
        const start = getInputs()[0];
        expect(document.querySelectorAll('.ms-filter-range-input.has-error').length).toBe(0);
        Simulate.change(start, { target: { value: '' } });
        expect(document.querySelectorAll('.ms-filter-range-input.has-error').length).toBe(1);
        Simulate.blur(start);
        expect(document.querySelectorAll('.ms-filter-range-input.has-error').length).toBe(0);
        expect(getInputs()[0].value).toBe('10');
        expect(spy.calls.length).toBe(0);
    });
    it('shows empty fields without a selection, with the bounds as hints, and saves nothing', () => {
        const actions = { onSelectionChange: () => {} };
        const spy = expect.spyOn(actions, 'onSelectionChange');
        const render = (selections) => act(() => {
            ReactDOM.render(<FilterRange filterData={numberFilter()} bounds={{ min: 0, max: 100 }} selections={selections} onSelectionChange={actions.onSelectionChange} />, document.getElementById("container"));
        });
        render([]);
        expect([...getInputs()].map(input => [input.value, input.getAttribute('placeholder')])).toEqual([['', '0'], ['', '100']]);
        render([{ start: 20, end: null }]);
        expect([...getInputs()].map(input => input.value)).toEqual(['20', '']);
        expect(spy.calls.length).toBe(0);
    });
    describe('forced selection', () => {
        const forced = (props) => {
            const actions = { onSelectionChange: () => {} };
            const spy = expect.spyOn(actions, 'onSelectionChange');
            act(() => {
                ReactDOM.render(<FilterRange filterData={numberFilter({ forceSelection: true, ...props.layout })} bounds={props.bounds} selections={props.selections} onSelectionChange={actions.onSelectionChange} />, document.getElementById("container"));
            });
            return spy.calls.map(call => call.arguments[0]);
        };
        it('saves the bounds for the ends that are not set', () => {
            expect(forced({ bounds: { min: 0, max: 100 }, selections: [] })).toEqual([[{ start: 0, end: 100 }]]);
            expect(forced({ bounds: { min: 0, max: 100 }, selections: [{ start: 20, end: null }] })).toEqual([[{ start: 20, end: 100 }]]);
        });
        it('saves only the end that is shown', () => {
            expect(forced({ bounds: { min: 0, max: 100 }, selections: [], layout: { rangeEnds: 'min' } })).toEqual([[{ start: 0, end: null }]]);
            expect(forced({ bounds: { min: 0, max: 100 }, selections: [], layout: { rangeEnds: 'max' } })).toEqual([[{ start: null, end: 100 }]]);
        });
        it('saves nothing when the selection is complete or the bounds are not known', () => {
            expect(forced({ bounds: { min: 0, max: 100 }, selections: [{ start: 20, end: 40 }] })).toEqual([]);
            expect(forced({ bounds: null, selections: [] })).toEqual([]);
        });
    });
    it('commits only the end that was typed', () => {
        const actions = { onSelectionChange: () => {} };
        const spy = expect.spyOn(actions, 'onSelectionChange');
        ReactDOM.render(<FilterRange filterData={numberFilter()} bounds={{ min: 0, max: 100 }} selections={[]} onSelectionChange={actions.onSelectionChange} />, document.getElementById("container"));
        typeAndLeave(getInputs()[0], '30');
        expect(spy.calls.length).toBe(1);
        expect(spy.calls[0].arguments[0]).toEqual([{ start: 30, end: null }]);
    });
    it('shows empty fields without bounds', () => {
        ReactDOM.render(<FilterRange filterData={numberFilter()} bounds={null} selections={[]} />, document.getElementById("container"));
        expect([...getInputs()].map(input => input.value)).toEqual(['', '']);
    });
    it('formats numbers with the format of the attribute', () => {
        const base = numberFilter({ variant: RANGE_VARIANTS.SLIDER });
        const filter = { ...base, data: { ...base.data, attributeFormats: { pm10: { format: '.1f' } } } };
        ReactDOM.render(<FilterRange filterData={filter} bounds={{ min: 0, max: 100 }} locale="en-US" />, document.getElementById("container"));
        const ticks = [...document.querySelectorAll('.ms-filter-range-slider .noUi-value')].map(tick => tick.textContent);
        expect(ticks).toEqual(['0.0', '100.0']);
    });
    describe('slider without a selection, as the slider of a list', () => {
        const slider = (props = {}) => {
            const actions = { onSelectionChange: () => {} };
            const spy = expect.spyOn(actions, 'onSelectionChange');
            ReactDOM.render(<FilterRange filterData={numberFilter({ variant: RANGE_VARIANTS.SLIDER, ...props.layout })} bounds={{ min: 0, max: 100 }} selections={props.selections || []} onSelectionChange={actions.onSelectionChange} locale="en-US" />, document.getElementById("container"));
            return spy;
        };
        const getBox = () => document.querySelector('.ms-filter-slider-selected-value').textContent;
        const isMarkedEmpty = () => document.querySelectorAll('.ms-filter-slider.ms-filter-slider--no-selection').length === 1;
        // a click on the ticks, at a ratio of their width
        const clickTicks = (ratio) => {
            const pips = document.querySelector('.ms-filter-range-slider .noUi-pips');
            const { left, width } = pips.getBoundingClientRect();
            // the ticks are drawn by the slider library, outside React: a native event reaches the handler
            act(() => {
                pips.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: left + width * ratio }));
            });
        };
        it('says that nothing is selected and hides the handles', () => {
            slider();
            expect(getBox()).toBe('widgets.filterWidget.sliderNotSelected');
            expect(isMarkedEmpty()).toBe(true);
        });
        it('shows the handles and the values with a selection', () => {
            slider({ selections: [{ start: 20, end: 60 }] });
            expect(getBox()).toBe('20 - 60');
            expect(isMarkedEmpty()).toBe(false);
        });
        it('starts the selection from the value clicked on the ticks', () => {
            const spy = slider();
            clickTicks(0.5);
            expect(spy.calls.map(call => call.arguments[0])).toEqual([[{ start: 50, end: 50 }]]);
        });
        it('moves the nearest end with a click on the ticks', () => {
            const spy = slider({ selections: [{ start: 20, end: 60 }] });
            clickTicks(0.9);
            clickTicks(0.1);
            expect(spy.calls.map(call => call.arguments[0])).toEqual([[{ start: 20, end: 90 }], [{ start: 10, end: 60 }]]);
        });
        it('never saves a start after the end when the ticks are clicked one after the other', () => {
            // both handles on the same stop: a click further right moves the end, one further left the start
            const right = slider({ selections: [{ start: 50, end: 50 }] });
            clickTicks(0.8);
            expect(right.calls.map(call => call.arguments[0])).toEqual([[{ start: 50, end: 80 }]]);
            const left = slider({ selections: [{ start: 50, end: 50 }] });
            clickTicks(0.2);
            expect(left.calls.map(call => call.arguments[0])).toEqual([[{ start: 20, end: 50 }]]);
        });
        it('starts only the end that is shown', () => {
            const spy = slider({ layout: { rangeEnds: 'min' } });
            clickTicks(0.3);
            expect(spy.calls.map(call => call.arguments[0])).toEqual([[{ start: 30, end: null }]]);
        });
    });
    it('draws the ticks of the slider again when the format of the attribute changes', () => {
        const base = numberFilter({ variant: RANGE_VARIANTS.SLIDER });
        const withFormat = (format) => ({ ...base, data: { ...base.data, attributeFormats: { pm10: { format } } } });
        const getTicks = () => [...document.querySelectorAll('.ms-filter-range-slider .noUi-value')].map(tick => tick.textContent);
        const render = (filter) => ReactDOM.render(<FilterRange filterData={filter} bounds={{ min: 0, max: 100 }} locale="en-US" />, document.getElementById("container"));
        render(base);
        expect(getTicks()).toEqual(['0', '100']);
        render(withFormat('.1f'));
        expect(getTicks()).toEqual(['0.0', '100.0']);
        render(withFormat('.2f'));
        expect(getTicks()).toEqual(['0.00', '100.00']);
    });
    it('shows the slider with the selected values and the bounds', () => {
        ReactDOM.render(<FilterRange filterData={numberFilter({ variant: RANGE_VARIANTS.SLIDER })} bounds={{ min: 0, max: 100 }} selections={[{ start: 10, end: null }]} locale="en-US" />, document.getElementById("container"));
        expect(document.querySelectorAll('.ms-filter-range-slider .noUi-handle').length).toBe(2);
        const getSelectedValue = () => [...document.querySelectorAll('.ms-filter-slider-selected-value')].map(box => box.textContent);
        expect(getSelectedValue()).toEqual(['10 - 100']);
        ReactDOM.render(<FilterRange filterData={numberFilter({ variant: RANGE_VARIANTS.SLIDER, rangeEnds: 'max' })} bounds={{ min: 0, max: 100 }} selections={[{ start: null, end: 40 }]} locale="en-US" />, document.getElementById("container"));
        expect(getSelectedValue()).toEqual(['40']);
        ReactDOM.render(<FilterRange filterData={numberFilter({ variant: RANGE_VARIANTS.SLIDER, showSelectedValue: false })} bounds={{ min: 0, max: 100 }} locale="en-US" />, document.getElementById("container"));
        expect(getSelectedValue()).toEqual([]);
        const ticks = [...document.querySelectorAll('.ms-filter-range-slider .noUi-value')].map(tick => tick.textContent);
        expect(ticks).toEqual(['0', '100']);
        expect(document.querySelectorAll('.ms-filter-range-fields').length).toBe(0);
    });
});

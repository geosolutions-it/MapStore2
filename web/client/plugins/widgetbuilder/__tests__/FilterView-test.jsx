/*
 * Copyright 2025, GeoSolutions.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */
import expect from 'expect';
import React from 'react';
import ReactDOM from 'react-dom';
import { Provider } from 'react-redux';
import { Simulate } from 'react-dom/test-utils';

import { FilterView } from '../FilterView';
import { TARGET_TYPES } from '../../../utils/InteractionUtils';

// Mock Redux store - FilterView renders ApplyStyleOutOfSyncInfo (a connected component) when showNoTargetsInfoTool is true
const store = {
    subscribe: () => {},
    dispatch: () => {},
    getState: () => ({})
};

const renderWithProvider = (component, container) => {
    ReactDOM.render(<Provider store={store}>{component}</Provider>, container);
};

describe('FilterView component', () => {
    beforeEach((done) => {
        document.body.innerHTML = '<div id="container"></div>';
        setTimeout(done);
    });

    afterEach((done) => {
        ReactDOM.unmountComponentAtNode(document.getElementById("container"));
        document.body.innerHTML = '';
        setTimeout(done);
    });

    const createMockFilterData = (variant = 'button', selectionMode = 'single', options = {}) => ({
        id: 'test-filter-1',
        layout: {
            variant,
            label: 'Test Filter',
            icon: 'filter',
            selectionMode: selectionMode,
            ...options
        }
    });

    const mockSelectableItems = [
        { id: '1', label: 'Option 1' },
        { id: '2', label: 'Option 2' }
    ];


    it('formats the labels with the format of their attribute', () => {
        const container = document.getElementById("container");
        const dateItems = [
            { id: '2025-01-15T00:00:00.000Z', label: '2025-01-15Z' },
            { id: '2025-03-21T00:00:00.000Z', label: '2025-03-21Z' }
        ];
        const filterData = {
            ...createMockFilterData('button', 'multiple'),
            data: { dataSource: 'features', valueAttribute: 'day', valueAttributeType: 'date' }
        };
        renderWithProvider(<FilterView filterData={filterData} selectableItems={dateItems} locale="it-IT" />, container);
        const rawLabels = [...container.querySelectorAll('.ms-filter-button-list-item')].map(item => item.textContent.trim());
        expect(rawLabels).toEqual(['2025-01-15Z', '2025-03-21Z']);

        const formattedFilterData = { ...filterData, data: { ...filterData.data, attributeFormats: { day: { type: 'custom', pattern: 'MMM YYYY' } } } };
        renderWithProvider(<FilterView filterData={formattedFilterData} selectableItems={dateItems} locale="it-IT" />, container);
        const labels = [...container.querySelectorAll('.ms-filter-button-list-item')].map(item => item.textContent.trim());
        expect(labels).toEqual(['Jan 2025', 'Mar 2025']);
    });

    it('formats number labels', () => {
        const container = document.getElementById("container");
        const filterData = {
            ...createMockFilterData('button', 'multiple'),
            data: { dataSource: 'features', valueAttribute: 'mass', valueAttributeType: 'number', attributeFormats: { mass: { format: ',.1f' } } }
        };
        renderWithProvider(<FilterView filterData={filterData} selectableItems={[{ id: '1500', label: '1500' }]} locale="en-US" />, container);
        const labels = [...container.querySelectorAll('.ms-filter-button-list-item')].map(item => item.textContent.trim());
        expect(labels).toEqual(['1,500.0']);
    });

    describe('header of an interval filter, as the one of a range of items', () => {
        const intervalData = (layout = {}) => {
            const base = createMockFilterData('slider', 'range');
            return {
                ...base,
                layout: { ...base.layout, ...layout },
                data: { dataSource: 'userDefined', userDefinedType: 'continuousInterval', valueAttribute: 'mass', valueAttributeType: 'number' }
            };
        };
        const renderHeader = (props) => {
            const container = document.getElementById("container");
            const actions = { onSelectionChange: () => {} };
            const spy = expect.spyOn(actions, 'onSelectionChange');
            renderWithProvider(<FilterView rangeBounds={{ min: 0, max: 10 }} onSelectionChange={actions.onSelectionChange} {...props} />, container);
            const buttons = [...container.querySelectorAll('.ms-filter-actions-wrap .btn-link')];
            return { spy, buttons, labels: buttons.map(button => button.textContent) };
        };
        it('selects the whole interval with Select All', () => {
            const { spy, buttons, labels } = renderHeader({ filterData: intervalData(), selections: [{ start: 1, end: 2 }] });
            expect(labels).toEqual(['widgets.filterWidget.selectAll', 'widgets.filterWidget.clear']);
            buttons[0].click();
            expect(spy.calls.map(call => call.arguments[0])).toEqual([[{ start: 0, end: 10 }]]);
        });
        it('clears the interval with Clear', () => {
            const { spy, buttons } = renderHeader({ filterData: intervalData(), selections: [{ start: 1, end: 2 }] });
            buttons[1].click();
            expect(spy.calls.map(call => call.arguments[0])).toEqual([[]]);
        });
        it('offers only Clear when the filter has one end', () => {
            expect(renderHeader({ filterData: intervalData({ rangeEnds: 'min' }), selections: [{ start: 1, end: null }] }).labels).toEqual(['widgets.filterWidget.clear']);
            expect(renderHeader({ filterData: intervalData({ rangeEnds: 'max' }), selections: [{ start: null, end: 2 }] }).labels).toEqual(['widgets.filterWidget.clear']);
        });
        it('disables Select All when the whole interval is selected, and has no Clear with a forced selection', () => {
            const whole = renderHeader({ filterData: intervalData(), selections: [{ start: 0, end: 10 }] });
            expect(whole.buttons[0].disabled).toBe(true);
            const forced = renderHeader({ filterData: intervalData({ forceSelection: true }), selections: [{ start: 1, end: 2 }] });
            expect(forced.labels).toEqual(['widgets.filterWidget.selectAll']);
        });
    });

    it('returns null when filterData is missing', () => {
        const container = document.getElementById("container");
        ReactDOM.render(<FilterView />, container);
        expect(container.innerHTML).toBe('');
    });

    it('renders a warning when componentMap does not contain the variant', () => {
        const container = document.getElementById("container");
        const filterData = createMockFilterData('unknown-variant');
        renderWithProvider(
            <FilterView
                filterData={filterData}
                selectableItems={mockSelectableItems}
            />,
            container
        );

        expect(container.querySelector('.ms-filter-view-unsupported-variant')).toExist();
        expect(container.textContent).toContain('widgets.filterWidget.unsupportedVariantMessage');
        expect(container.querySelector('.ms-filter-button-list-item')).toNotExist();
    });

    it('renders button component when variant is button', () => {
        const container = document.getElementById("container");
        const filterData = createMockFilterData('button');

        renderWithProvider(
            <FilterView
                filterData={filterData}
                selectableItems={mockSelectableItems}
            />,
            container
        );

        expect(document.querySelector('.ms-filter-button-list-item')).toExist();
    });

    it('renders checkbox component when variant is checkbox, single selection', () => {
        const container = document.getElementById("container");
        const filterData = createMockFilterData('checkbox');

        renderWithProvider(
            <FilterView
                filterData={filterData}
                selectableItems={mockSelectableItems}
            />,
            container
        );

        expect(document.querySelector('input[type="radio"]')).toExist();
    });
    it('renders checkbox component when variant is checkbox, multiselect', () => {
        const container = document.getElementById("container");
        const filterData = createMockFilterData('checkbox', 'multiple');

        renderWithProvider(
            <FilterView
                filterData={filterData}
                selectableItems={mockSelectableItems}
            />,
            container
        );
        expect(document.querySelector('input[type="checkbox"]')).toExist();
    });

    it('renders switch component when variant is switch', () => {
        const container = document.getElementById("container");
        const filterData = createMockFilterData('switch');

        renderWithProvider(
            <FilterView
                filterData={filterData}
                selectableItems={mockSelectableItems}
            />,
            container
        );

        expect(container.querySelector('.mapstore-switch-btn')).toExist();
    });

    it('renders dropdown component when variant is dropdown, single', () => {
        const container = document.getElementById("container");
        const filterData = createMockFilterData('dropdown');

        renderWithProvider(
            <FilterView
                filterData={filterData}
                selectableItems={mockSelectableItems}
            />,
            container
        );
        expect(container.querySelector('.ms-filter-widget-dropdown.Select--single')).toExist();

    });
    it('renders dropdown component when variant is dropdown, multiple', () => {
        const container = document.getElementById("container");
        const filterData = createMockFilterData('dropdown', 'multiple');

        renderWithProvider(
            <FilterView
                filterData={filterData}
                selectableItems={mockSelectableItems}
            />,
            container
        );
        expect(container.querySelector('.ms-filter-widget-dropdown.Select--multi')).toExist();

    });

    it('renders slider component when variant is slider', () => {
        const container = document.getElementById("container");
        const filterData = createMockFilterData('slider', 'single');

        renderWithProvider(
            <FilterView
                filterData={filterData}
                selectableItems={[
                    { id: '1', label: 'One' },
                    { id: '2', label: 'Two' },
                    { id: '3', label: 'Three' }
                ]}
                selections={['2']}
            />,
            container
        );

        expect(container.querySelector('.ms-filter-slider')).toExist();
    });

    it('shows an error message instead of slider when filter has only one selectable item', () => {
        const container = document.getElementById("container");
        const filterData = createMockFilterData('slider', 'single');

        renderWithProvider(
            <FilterView
                filterData={filterData}
                selectableItems={[
                    { id: '1', label: 'One' }
                ]}
                selections={['1']}
            />,
            container
        );

        expect(container.querySelector('.ms-filter-slider')).toNotExist();
        expect(container.querySelector('.ms-filter-view-slider-error')).toExist();
    });

    it('shows selected label outside the slider', () => {
        const container = document.getElementById("container");
        const filterData = createMockFilterData('slider', 'single', {
            showSelectedValue: true
        });

        renderWithProvider(
            <FilterView
                filterData={filterData}
                selectableItems={[
                    { id: '1', label: 'One' },
                    { id: '2', label: 'Two' }
                ]}
                selections={['2']}
            />,
            container
        );

        const selectedValue = container.querySelector('.ms-filter-slider-selected-value');
        expect(selectedValue).toExist();
        expect(selectedValue.textContent).toContain('Two');
    });

    it('renders tick labels in the slider', () => {
        const container = document.getElementById("container");
        const filterData = createMockFilterData('slider', 'single', {
            showTicks: true,
            tickValues: '1693307400000',
            tickLabels: 'Event',
            tickAngle: 90
        });

        renderWithProvider(
            <FilterView
                filterData={filterData}
                selectableItems={[
                    { id: '1693307400000', label: '1693307400000' },
                    { id: '1693307400001', label: '1693307400001' }
                ]}
                selections={['1693307400000']}
            />,
            container
        );

        expect(container.querySelector('.ms-filter-slider--with-ticks')).toExist();
        expect(container.querySelector('.ms-filter-slider-control').style.getPropertyValue('--ms-filter-slider-tick-angle')).toBe('90deg');
        const tickLabels = container.querySelectorAll('.noUi-value');
        expect(tickLabels.length).toBeGreaterThan(0);
        expect(container.textContent).toContain('Event');
    });

    it('preserves blank tick labels when parsing slider tick labels', () => {
        const container = document.getElementById("container");
        const filterData = createMockFilterData('slider', 'single', {
            showTicks: true,
            tickValues: '1, 2, 3',
            tickLabels: 'Start, , End'
        });

        renderWithProvider(
            <FilterView
                filterData={filterData}
                selectableItems={[
                    { id: '1', label: 'One' },
                    { id: '2', label: 'Middle Tick' },
                    { id: '3', label: 'Three' }
                ]}
                selections={['1']}
            />,
            container
        );

        expect(container.textContent).toContain('Start');
        expect(container.textContent).toContain('End');
        expect(container.textContent).toNotContain('Middle Tick');
    });

    it('shows missing parameters message when missingParameters is true', () => {
        const container = document.getElementById("container");
        const filterData = createMockFilterData('button');

        renderWithProvider(
            <FilterView
                filterData={filterData}
                missingParameters
                selectableItems={mockSelectableItems}
            />,
            container
        );

        expect(container.innerHTML).toExist();
        // Check for the message id
        expect(container.textContent).toContain('widgets.filterWidget.missingParametersMessage');
        // Also verify the container class is present
        expect(container.querySelector('.filter-view-widget-missing-parameter')).toExist();
    });

    describe('no target info', () => {
        const filterData = createMockFilterData('button');
        const MOCK_PATH = "map.layers['456']";
        const MOCK_INTERACTIONS = [{
            id: 'interaction-1',
            plugged: true,
            target: {nodePath: MOCK_PATH}

        }];
        const MOCK_ACTIVE_TARGETS = {
            [MOCK_PATH]: true
        };
        it('DO NOT show no target info when no target is present', () => {
            const container = document.getElementById("container");
            renderWithProvider(<FilterView
                interactions={MOCK_INTERACTIONS}
                activeTargets={MOCK_ACTIVE_TARGETS}
                filterData={filterData}
                selectableItems={mockSelectableItems}
            />, container);
            expect(document.querySelector('.ms-filter-selector-header .mapstore-info-popover')).toNotExist();

        });
        it('show no target info when no target is NOT present', () => {
            const container = document.getElementById("container");
            renderWithProvider(<FilterView
                interactions={MOCK_INTERACTIONS}
                activeTargets={{}}
                filterData={filterData}
                selectableItems={mockSelectableItems}
            />, container);
            expect(document.querySelector('.ms-filter-selector-header .mapstore-info-popover')).toExist();

        });
        it('show no target info when connected interactions are inactive', () => {
            const container = document.getElementById("container");
            renderWithProvider(<FilterView
                interactions={MOCK_INTERACTIONS}
                inactiveInteractionIds={MOCK_INTERACTIONS.map(interaction => interaction.id)}
                activeTargets={MOCK_ACTIVE_TARGETS}
                filterData={filterData}
                selectableItems={mockSelectableItems}
            />, container);
            expect(document.querySelector('.ms-filter-selector-header .mapstore-info-popover')).toExist();

        });
        it('when `showNoTargetsInfo` flag is false, hide the advice', () => {
            const container = document.getElementById("container");
            renderWithProvider(<FilterView
                showNoTargetsInfo={false}
                interactions={MOCK_INTERACTIONS}
                activeTargets={{}}
                filterData={filterData}
                selectableItems={mockSelectableItems}
            />, container);

            expect(document.querySelector('.ms-filter-selector-header .mapstore-info-popover')).toNotExist();

        });
    });
    it('shows loading spinner when loading is true', () => {
        const container = document.getElementById("container");
        const filterData = createMockFilterData('button');

        renderWithProvider(
            <FilterView
                filterData={filterData}
                loading
                selectableItems={mockSelectableItems}
            />,
            container
        );

        expect(container.innerHTML).toExist();
        // Check for loading overlay div that wraps LoadingSpinner
        const loadingOverlay = container.querySelector('div[style*="position: absolute"]');
        expect(loadingOverlay).toExist();
    });

    it('shows error message when fetchError is true', () => {
        const container = document.getElementById("container");
        const filterData = createMockFilterData('button');

        renderWithProvider(
            <FilterView
                filterData={filterData}
                fetchError
                selectableItems={mockSelectableItems}
            />,
            container
        );

        expect(container.innerHTML).toExist();
        // Check for the warning icon
        expect(container.querySelector('.glyphicon-warning-sign')).toExist();
        // Check for the error message translation key
        expect(container.textContent).toContain('widgets.filterWidget.fetchError');
    });

    it('disables map.time apply dimension selection when timeline range is enabled', () => {
        const container = document.getElementById("container");
        const onSelectionChangeSpy = expect.createSpy();
        const filterData = createMockFilterData('button');

        renderWithProvider(
            <FilterView
                filterData={filterData}
                selectableItems={[
                    { id: '2024-01-01T00:00:00.000Z', label: '2024-01-01' }
                ]}
                currentTime="2024-01-01T00:00:00.000Z"
                syncCurrentTime
                timelineRangeEnabled
                interactions={[{
                    plugged: true,
                    targetType: 'applyDimension',
                    target: { nodePath: 'map.time' }
                }]}
                onSelectionChange={onSelectionChangeSpy}
            />,
            container
        );

        expect(container.querySelector('.ms-filter-view-map-time-range-disabled')).toExist();
        expect(container.textContent).toContain('widgets.filterWidget.mapTimeRangeDisabledMessage');
        expect(container.querySelector('.ms-filter-button-list-item')).toNotExist();

    });

    it('does not call onSelectionChange when forceSelection is true and user clicks checkbox with value 1 to deselect', () => {
        const container = document.getElementById("container");
        const onSelectionChangeSpy = expect.createSpy();
        const filterData = createMockFilterData('checkbox', 'multiple', { forceSelection: true });

        renderWithProvider(
            <FilterView
                filterData={filterData}
                selectableItems={mockSelectableItems}
                selections={['1']}
                onSelectionChange={onSelectionChangeSpy}
            />,
            container
        );

        // Checkbox for value 1 (Option 1) is the first checkbox in the list
        const checkboxForOption1 = container.querySelector('.ms-filter-checkbox-list input[type="checkbox"]');
        expect(checkboxForOption1).toExist();
        // Click to uncheck (deselect) - with forceSelection on, onSelectionChange must not be called
        Simulate.change(checkboxForOption1, { target: { checked: false } });

        expect(onSelectionChangeSpy).toNotHaveBeenCalled();
    });

    // it('renders the per-item disable toggle and collapse toggle when showItemToolbar is set', () => {
    it('renders the per-item toolbar when showItemToolbar is set', () => {
        const container = document.getElementById("container");
        const filterData = createMockFilterData('checkbox', 'multiple');

        renderWithProvider(
            <FilterView
                filterData={filterData}
                selectableItems={mockSelectableItems}
                showItemToolbar
                onToggleDisabled={() => {}}
            />,
            container
        );

        // check for the Disable toggle
        expect(container.querySelector('.mapstore-switch-btn-xs')).toExist();
        // check for the Collapse toggle
        expect(container.querySelector('.ms-filter-collapse-toggle')).toExist();
        expect(container.querySelector('.ms-filter-card-toolbar')).toExist();
    });


    it('starts collapsed when layout.defaultExpanded is false and showItemToolbar is true', () => {
        const container = document.getElementById("container");
        const filterData = createMockFilterData('checkbox', 'multiple', { defaultExpanded: false });

        renderWithProvider(
            <FilterView
                filterData={filterData}
                selectableItems={mockSelectableItems}
                showItemToolbar
                onToggleDisabled={() => {}}
            />,
            container
        );

        expect(container.querySelector('.ms-filter-checkbox-list')).toNotExist();
    });

    it('does not start collapsed when layout.defaultExpanded is false but showItemToolbar is false', () => {
        const container = document.getElementById("container");
        const filterData = createMockFilterData('checkbox', 'multiple', { defaultExpanded: false });

        renderWithProvider(
            <FilterView
                filterData={filterData}
                selectableItems={mockSelectableItems}
                onToggleDisabled={() => {}}
            />,
            container
        );

        expect(container.querySelector('.ms-filter-checkbox-list')).toExist();
    });

    it('updates isCollapsed state when showItemToolbar or layout.defaultExpanded props change', () => {
        const container = document.getElementById("container");
        const filterDataExpanded = createMockFilterData('checkbox', 'multiple', { defaultExpanded: true });
        const filterDataCollapsed = createMockFilterData('checkbox', 'multiple', { defaultExpanded: false });

        renderWithProvider(
            <FilterView
                filterData={filterDataExpanded}
                selectableItems={mockSelectableItems}
                showItemToolbar
            />,
            container
        );
        expect(container.querySelector('.ms-filter-checkbox-list')).toExist();

        renderWithProvider(
            <FilterView
                filterData={filterDataCollapsed}
                selectableItems={mockSelectableItems}
                showItemToolbar
            />,
            container
        );
        expect(container.querySelector('.ms-filter-checkbox-list')).toNotExist();

        renderWithProvider(
            <FilterView
                filterData={filterDataCollapsed}
                selectableItems={mockSelectableItems}
                showItemToolbar={false}
            />,
            container
        );
        expect(container.querySelector('.ms-filter-checkbox-list')).toExist();
    });

    it('passes showZoomButton correctly to FilterItemToolbar based on interactions', () => {
        const container = document.getElementById("container");
        const filterData = createMockFilterData('checkbox', 'multiple');
        const interactions = [{
            plugged: true,
            targetType: TARGET_TYPES.APPLY_ZOOM_TO,
            target: {},
            configuration: { autoZoom: false }
        }];

        renderWithProvider(
            <FilterView
                filterData={filterData}
                selectableItems={mockSelectableItems}
                showItemToolbar
                interactions={interactions}
                onZoomToFilterExtent={() => {}}
            />,
            container
        );
        const zoomBtn = container.querySelector('.ms-filter-card-toolbar .glyphicon-zoom-to');
        expect(zoomBtn).toExist();
    });
    it('hide expand/collapse in Filter wizard', () => {
        const container = document.getElementById("container");
        const filterData = createMockFilterData('checkbox', 'multiple', { defaultExpanded: false });

        renderWithProvider(
            <FilterView
                filterData={filterData}
                selectableItems={mockSelectableItems}
            />,
            container
        );
        expect(container.querySelector('.ms-filter-checkbox-list')).toExist();
        expect(container.querySelector('.ms-filter-collapse-toggle')).toNotExist();
    });

    it('renders the description info popover when layout.description is set', () => {
        const container = document.getElementById("container");
        const filterData = createMockFilterData('checkbox', 'multiple', { description: 'Some description' });

        renderWithProvider(
            <FilterView
                filterData={filterData}
                selectableItems={mockSelectableItems}
            />,
            container
        );

        expect(container.querySelector('.ms-filter-title-wrap .mapstore-info-popover')).toExist();
    });

    it('dims the body and hides the select-all tools when the filter is disabled', () => {
        const container = document.getElementById("container");
        const filterData = { ...createMockFilterData('checkbox', 'multiple'), disabled: true };

        renderWithProvider(
            <FilterView
                filterData={filterData}
                selectableItems={mockSelectableItems}
                showItemToolbar
                onToggleDisabled={() => {}}
            />,
            container
        );

        const dimmed = container.querySelector('div[style*="pointer-events: none"]');
        expect(dimmed).toExist();
        expect(container.querySelector('.ms-filter-checkbox-list')).toExist();
        expect(container.querySelector('.ms-filter-disable-toggle')).toExist();
        expect(container.textContent).toNotContain('widgets.filterWidget.selectAll');
    });

    it('renders later titles when showConnectedLayers is true and active targets exist', () => {
        const container = document.getElementById("container");
        const filterData = createMockFilterData('checkbox', 'single', { showConnectedLayers: true });
        const mockInteractions = [{
            id: 'int-1',
            plugged: true,
            target: {
                nodePath: 'layer-1',
                metaData: {
                    constraints: {
                        layer: { name: 'layer-1', title: 'Layer One' }
                    }
                }
            }
        }];
        const mockActiveTargets = { 'layer-1': true };

        renderWithProvider(
            <FilterView
                filterData={filterData}
                selectableItems={mockSelectableItems}
                interactions={mockInteractions}
                activeTargets={mockActiveTargets}
            />,
            container
        );

        expect(container.querySelector('.ms-filter-layers')).toExist();
        expect(container.textContent).toContain('Layer One');
    });

    it('does not render layer titles when showConnectedLayers is false', () => {
        const container = document.getElementById("container");
        const filterData = createMockFilterData('checkbox', 'single', { showConnectedLayers: false });
        const mockInteractions = [{
            id: 'int-1',
            plugged: true,
            target: {
                nodePath: 'layer-1',
                metaData: {
                    constraints: {
                        layer: { name: 'layer-1', title: 'Layer One' }
                    }
                }
            }
        }];
        const mockActiveTargets = { 'layer-1': true };

        renderWithProvider(
            <FilterView
                filterData={filterData}
                selectableItems={mockSelectableItems}
                interactions={mockInteractions}
                activeTargets={mockActiveTargets}
            />,
            container
        );

        expect(container.querySelector('.ms-filter-layers')).toNotExist();
    });
});


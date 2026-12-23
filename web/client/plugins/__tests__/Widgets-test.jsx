/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import expect from 'expect';
import React from 'react';
import ReactDOM from 'react-dom';
import { Simulate } from 'react-dom/test-utils';

import WidgetsPlugin from '../Widgets';
import browser from '../../reducers/browser';
import { configureMap } from '../../actions/config';
import { getPluginForTest } from './pluginsTestUtils';

const customWidget = {
    id: 'custom-widget-test',
    title: 'Custom Widget From Items',
    widgetType: 'custom',
    type: 'custom-type-from-items'
};

const filterWidget = {
    id: 'filter-widget-test',
    title: 'Filter Widget',
    widgetType: 'filter',
    dataGrid: { w: 1, h: 1, x: 5, y: 3 },
    filters: [{
        id: 'filter-1',
        layout: { variant: 'checkbox', label: 'Filter 1', selectionMode: 'multiple' },
        data: { dataSource: 'features' },
        items: [{ id: 'item-1', label: 'Item 1' }]
    }],
    selections: {}
};

const getMobilePlugin = (floating) => getPluginForTest(
    WidgetsPlugin,
    {
        browser: { mobile: true },
        widgets: {
            containers: { floating },
            builder: {
                settings: {
                    step: 0
                }
            }
        }
    },
    undefined,
    [],
    { browser }
);

describe('Widgets plugin', () => {
    beforeEach((done) => {
        document.body.innerHTML = '<div id="container"></div>';
        setTimeout(done);
    });

    afterEach((done) => {
        ReactDOM.unmountComponentAtNode(document.getElementById('container'));
        document.body.innerHTML = '';
        setTimeout(done);
    });

    it('renders custom widget providers resolved from plugin items', () => {
        const ItemsCustomComponent = ({ title }) => (
            <div className="custom-widget-from-items">{title}</div>
        );
        const { Plugin } = getPluginForTest(
            WidgetsPlugin,
            {
                widgets: {
                    containers: {
                        floating: {
                            widgets: [customWidget]
                        }
                    },
                    builder: {
                        settings: {
                            step: 0
                        }
                    }
                }
            },
            undefined,
            [],
            undefined,
            [],
            {},
            [{
                name: 'ItemsCustomWidget',
                target: 'widget',
                type: 'custom-type-from-items',
                position: 1,
                Component: ItemsCustomComponent
            }]
        );

        ReactDOM.render(<Plugin />, document.getElementById('container'));

        const container = document.getElementById('container');
        expect(container.querySelector('.custom-widget-from-items')).toExist();
        expect(container.querySelector('.custom-widget-from-items').textContent).toBe('Custom Widget From Items');
    });

    it('renders the widget on mobile when the loaded map has only the desktop layout', () => {
        const { Plugin, store } = getMobilePlugin({ widgets: [] });

        ReactDOM.render(<Plugin />, document.getElementById('container'));
        store.dispatch(configureMap({
            widgetsConfig: {
                widgets: [filterWidget],
                layouts: { md: [{ i: filterWidget.id, w: 1, h: 1, x: 5, y: 3 }] }
            }
        }));

        const container = document.getElementById('container');
        expect(container.querySelectorAll('.mapstore-widget-card.single-widget').length).toBe(1);
        expect(container.querySelector('.mapstore-widget-filter-content')).toExist();
    });

    it('updates the filter widget selection on mobile', () => {
        const { Plugin, store } = getMobilePlugin({
            widgets: [filterWidget],
            layouts: { xxs: [{ i: filterWidget.id, w: 1, h: 1, x: 0, y: 0 }] }
        });
        const getSelection = () => store.getState().widgets.containers.floating.widgets[0].selections['filter-1'];
        const getCheckbox = () => document.querySelector('.ms-filter-checkbox-list input[type="checkbox"]');

        ReactDOM.render(<Plugin />, document.getElementById('container'));

        expect(getCheckbox()).toExist();
        expect(getCheckbox().checked).toBe(false);
        Simulate.change(getCheckbox());
        expect(getSelection()).toEqual(['item-1']);
        expect(getCheckbox().checked).toBe(true);
        Simulate.change(getCheckbox());
        expect(getSelection()).toEqual([]);
        expect(getCheckbox().checked).toBe(false);
    });
});

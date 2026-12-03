/**
 * Copyright 2016, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */
import React from 'react';

import ReactDOM from 'react-dom';
import expect from 'expect';
import TestUtils from 'react-dom/test-utils';
import Catalog from '../datasets/Catalog';

describe('Test Catalog panel', () => {
    beforeEach((done) => {
        document.body.innerHTML = '<div id="container"></div>';
        setTimeout(done);
    });
    afterEach((done) => {
        ReactDOM.unmountComponentAtNode(document.getElementById("container"));
        document.body.innerHTML = '';
        setTimeout(done);
    });
    it('creates the component with defaults', () => {
        const SERVICE = {
            type: "csw",
            url: "http://sample.service/catalog",
            title: "csw"
        };
        ReactDOM.render(<Catalog
            services={{ "csw": SERVICE}}
            selectedService="csw"
            selectedFormat="csw"
        />, document.getElementById("container"));
        const catalog = document.querySelector('.ms-catalog');
        expect(catalog).toBeTruthy();
    });
    it('clears search text and layer selections, then refreshes the first page with a single search', () => {
        const SERVICE = {
            type: 'csw',
            url: 'http://sample.service/catalog',
            title: 'csw'
        };
        const actions = {
            onChangeText: () => {},
            clearSelection: () => {},
            onSearch: () => {}
        };
        const spyOnChangeText = expect.spyOn(actions, 'onChangeText');
        const spyOnClearSelection = expect.spyOn(actions, 'clearSelection');
        const spyOnSearch = expect.spyOn(actions, 'onSearch');
        ReactDOM.render(<Catalog
            services={{ csw: SERVICE }}
            selectedService="csw"
            selectedFormat="csw"
            searchText="layer"
            onChangeText={actions.onChangeText}
            clearSelection={actions.clearSelection}
            onSearch={actions.onSearch}
        />, document.getElementById('container'));

        const clearButton = document.querySelector('.glyphicon-1-close').closest('button');
        TestUtils.Simulate.click(clearButton);

        expect(spyOnChangeText.calls.length).toBe(1);
        expect(spyOnChangeText.calls[0].arguments).toEqual(['', { skipAutoSearch: true }]);
        expect(spyOnClearSelection.calls.length).toBe(1);
        expect(spyOnSearch.calls.length).toBe(1);
        expect(spyOnSearch.calls[0].arguments[0]).toEqual({
            format: 'csw',
            url: 'http://sample.service/catalog',
            startPosition: 1,
            maxRecords: 12,
            text: '',
            options: {
                filters: {},
                sort: '-date',
                service: SERVICE
            }
        });
    });
    it('clears layer selections when submitting a search', () => {
        const SERVICE = {
            type: 'csw',
            url: 'http://sample.service/catalog',
            title: 'csw'
        };
        const actions = {
            onChangeText: () => {},
            clearSelection: () => {}
        };
        const spyOnChangeText = expect.spyOn(actions, 'onChangeText');
        const spyOnClearSelection = expect.spyOn(actions, 'clearSelection');
        ReactDOM.render(<Catalog
            services={{ csw: SERVICE }}
            selectedService="csw"
            selectedFormat="csw"
            searchText="layer"
            onChangeText={actions.onChangeText}
            clearSelection={actions.clearSelection}
        />, document.getElementById('container'));

        const searchButton = document.querySelector('.glyphicon-search').closest('button');
        TestUtils.Simulate.click(searchButton);

        expect(spyOnClearSelection.calls.length).toBe(1);
        expect(spyOnChangeText.calls.length).toBe(1);
        expect(spyOnChangeText.calls[0].arguments[0]).toBe('layer');
    });
    it('clears search text and active filters while preserving sort', () => {
        const SERVICE = {
            type: 'geonode',
            url: 'http://sample.service/geonode',
            title: 'GeoNode'
        };
        const filters = {
            'filter{category.identifier.in}': ['environment']
        };
        const actions = {
            onChangeText: () => {},
            onSearch: () => {}
        };
        const spyOnChangeText = expect.spyOn(actions, 'onChangeText');
        const spyOnSearch = expect.spyOn(actions, 'onSearch');
        ReactDOM.render(<Catalog
            services={{ geonode: SERVICE }}
            selectedService="geonode"
            selectedFormat="geonode"
            searchText="layer"
            searchOptions={{
                url: 'http://sample.service/geonode',
                filters,
                sort: 'title'
            }}
            onChangeText={actions.onChangeText}
            onSearch={actions.onSearch}
        />, document.getElementById('container'));

        const clearButton = document.querySelector('.glyphicon-1-close').closest('button');
        TestUtils.Simulate.click(clearButton);

        expect(spyOnChangeText.calls.length).toBe(1);
        expect(spyOnChangeText.calls[0].arguments).toEqual(['', { skipAutoSearch: true }]);
        expect(spyOnSearch.calls.length).toBe(1);
        expect(spyOnSearch.calls[0].arguments[0]).toEqual({
            format: 'geonode',
            url: 'http://sample.service/geonode',
            startPosition: 1,
            maxRecords: 12,
            text: '',
            options: {
                filters: {},
                sort: 'title',
                service: SERVICE
            }
        });
    });
    it('triggers search on autoload service', (done) => {
        const SERVICE = {
            type: "csw",
            url: "http://sample.service/catalog",
            title: "csw",
            autoload: true
        };
        ReactDOM.render(<Catalog
            services={{ "csw": SERVICE}}
            selectedService="csw"
            selectedFormat="csw"
            onSearch={(props) => {
                expect(props).toEqual({
                    format: 'csw',
                    url: 'http://sample.service/catalog',
                    startPosition: 1,
                    maxRecords: 12,
                    text: '',
                    options: {
                        filters: {},
                        sort: '-date',
                        service: SERVICE
                    }
                });
                done();
            }}
        />, document.getElementById("container"));
    });
    it('clears new service status without duplicate autoload search', (done) => {
        const SERVICE = {
            type: "csw",
            url: "http://sample.service/catalog",
            title: "csw",
            autoload: true
        };
        const actions = {
            setNewServiceStatus: () => {},
            onSearch: () => {}
        };
        const spyOnStatus = expect.spyOn(actions, 'setNewServiceStatus');
        const spyOnSearch = expect.spyOn(actions, 'onSearch');
        ReactDOM.render(<Catalog
            services={{ "csw": SERVICE}}
            selectedService="csw"
            selectedFormat="csw"
            onSearch={actions.onSearch}
            isNewServiceAdded
            setNewServiceStatus={actions.setNewServiceStatus}
        />, document.getElementById("container"));

        setTimeout(() => {
            expect(spyOnSearch.calls.length).toBe(0);
            expect(spyOnStatus).toHaveBeenCalled();
            expect(spyOnStatus.calls[0].arguments[0]).toBe(false);
            done();
        }, 0);
    });
    it('does not autoload again when the current service already has results', (done) => {
        const SERVICE = {
            type: "csw",
            url: "http://sample.service/catalog",
            title: "csw",
            autoload: true
        };
        const actions = {
            onSearch: () => {},
            clearSelection: () => {}
        };
        const spyOnSearch = expect.spyOn(actions, 'onSearch');
        const spyOnClearSelection = expect.spyOn(actions, 'clearSelection');
        ReactDOM.render(<Catalog
            services={{ "csw": SERVICE}}
            selectedService="csw"
            selectedFormat="csw"
            result={{ numberOfRecordsMatched: 24 }}
            searchOptions={{ url: 'http://sample.service/catalog', startPosition: 13 }}
            records={[{ identifier: 'csw-1', title: 'Catalog Layer', references: [] }]}
            selected={[]}
            layers={[]}
            loadingLayers={[]}
            onSelect={() => {}}
            onAddSelected={() => {}}
            onAddLayer={() => {}}
            onSearch={actions.onSearch}
            clearSelection={actions.clearSelection}
        />, document.getElementById("container"));

        setTimeout(() => {
            const activePage = document.querySelector('.pagination .active a, .pagination .active span');
            expect(spyOnSearch.calls.length).toBe(0);
            expect(spyOnClearSelection.calls.length).toBe(0);
            expect(activePage.textContent).toBe('2');
            done();
        }, 0);
    });
    it('does not clear selected records on initial render', (done) => {
        const SERVICE = {
            type: "csw",
            url: "http://sample.service/catalog",
            title: "csw"
        };
        const actions = {
            clearSelection: () => {}
        };
        const spyOnClearSelection = expect.spyOn(actions, 'clearSelection');
        ReactDOM.render(<Catalog
            services={{ "csw": SERVICE}}
            selectedService="csw"
            selectedFormat="csw"
            records={[{ identifier: 'csw-1', title: 'Catalog Layer', references: [] }]}
            selected={[{ identifier: 'csw-1', title: 'Catalog Layer', references: [] }]}
            layers={[]}
            loadingLayers={[]}
            onSelect={() => {}}
            onAddSelected={() => {}}
            onAddLayer={() => {}}
            clearSelection={actions.clearSelection}
        />, document.getElementById("container"));

        setTimeout(() => {
            expect(spyOnClearSelection.calls.length).toBe(0);
            done();
        }, 0);
    });
    it('uses filters and sort from current search options after remount', (done) => {
        const SERVICE = {
            type: "geonode",
            url: "http://sample.service/geonode",
            title: "GeoNode"
        };
        const filters = {'filter{category.identifier.in}': ['environment']};
        const actions = {
            onSearch: () => {}
        };
        const spyOnSearch = expect.spyOn(actions, 'onSearch');
        ReactDOM.render(<Catalog
            services={{ "geonode": SERVICE}}
            selectedService="geonode"
            selectedFormat="geonode"
            result={{ numberOfRecordsMatched: 24 }}
            searchOptions={{
                url: 'http://sample.service/geonode',
                startPosition: 1,
                filters,
                sort: 'title'
            }}
            records={[{ identifier: 'geo-1', title: 'Geo Layer', references: [], isValid: true }]}
            selected={[]}
            layers={[]}
            loadingLayers={[]}
            onSelect={() => {}}
            onAddSelected={() => {}}
            onAddLayer={() => {}}
            onSearch={actions.onSearch}
        />, document.getElementById("container"));

        setTimeout(() => {
            const page2 = [...document.querySelectorAll('.pagination a')]
                .find((node) => node.textContent === '2');
            TestUtils.Simulate.click(page2);
            expect(spyOnSearch.calls.length).toBe(1);
            expect(spyOnSearch.calls[0].arguments[0]).toEqual({
                format: 'geonode',
                url: 'http://sample.service/geonode',
                startPosition: 13,
                maxRecords: 12,
                text: '',
                options: {
                    filters,
                    sort: 'title',
                    service: SERVICE
                }
            });
            done();
        }, 0);
    });
    it('does not autoload again while catalog is loading', (done) => {
        const SERVICE = {
            type: "csw",
            url: "http://sample.service/catalog",
            title: "csw",
            autoload: true
        };
        const actions = {
            onSearch: () => {}
        };
        const spyOnSearch = expect.spyOn(actions, 'onSearch');
        ReactDOM.render(<Catalog
            services={{ "csw": SERVICE}}
            selectedService="csw"
            selectedFormat="csw"
            loading
            onSearch={actions.onSearch}
        />, document.getElementById("container"));

        setTimeout(() => {
            expect(spyOnSearch.calls.length).toBe(0);
            done();
        }, 0);
    });
    it('does not autoload again when current catalog has a loading error', (done) => {
        const SERVICE = {
            type: "csw",
            url: "http://sample.service/catalog",
            title: "csw",
            autoload: true
        };
        const actions = {
            onSearch: () => {}
        };
        const spyOnSearch = expect.spyOn(actions, 'onSearch');
        ReactDOM.render(<Catalog
            services={{ "csw": SERVICE}}
            selectedService="csw"
            selectedFormat="csw"
            loadingError="error"
            onSearch={actions.onSearch}
        />, document.getElementById("container"));

        setTimeout(() => {
            expect(spyOnSearch.calls.length).toBe(0);
            done();
        }, 0);
    });
    it('does not autoload in edit mode', (done) => {
        const SERVICE = {
            type: "csw",
            url: "http://sample.service/catalog",
            title: "csw",
            autoload: true
        };
        const actions = {
            onSearch: () => {}
        };
        const spyOnSearch = expect.spyOn(actions, 'onSearch');
        ReactDOM.render(<Catalog
            services={{ "csw": SERVICE}}
            selectedService="csw"
            selectedFormat="csw"
            mode="edit"
            onSearch={actions.onSearch}
        />, document.getElementById("container"));

        setTimeout(() => {
            expect(spyOnSearch.calls.length).toBe(0);
            expect(document.querySelector('.ms-catalog-service-editor')).toBeTruthy();
            done();
        }, 0);
    });
    it('renders editor in edit mode', () => {
        const SERVICE = {
            type: "csw",
            url: "http://sample.service/catalog",
            title: "csw"
        };
        ReactDOM.render(<Catalog
            services={{ "csw": SERVICE}}
            selectedService="csw"
            mode="edit"
        />, document.getElementById("container"));
        expect(document.querySelector('.ms-catalog-service-editor')).toBeTruthy();
    });

    it('offers GeoJSON sources with the existing title and URL inputs', () => {
        const onChangeTitle = expect.createSpy();
        const onChangeUrl = expect.createSpy();
        ReactDOM.render(<Catalog
            services={{}}
            mode="edit"
            service={{ type: 'geojson', title: 'Points', url: 'https://example.com/data.geojson' }}
            onChangeTitle={onChangeTitle}
            onChangeUrl={onChangeUrl}
        />, document.getElementById('container'));

        expect(document.querySelector('#service-type option[value="geojson"]').textContent).toBe('GeoJSON');
        expect(document.querySelector('#service-type').value).toBe('geojson');
        expect(document.querySelector('#service-title').value).toBe('Points');
        expect(document.querySelector('#URL').value).toBe('https://example.com/data.geojson');
        TestUtils.Simulate.change(document.querySelector('#service-title'), { target: { value: 'New title' } });
        TestUtils.Simulate.change(document.querySelector('#URL'), { target: { value: 'https://example.com/other' } });
        expect(onChangeTitle.calls[0].arguments).toEqual(['New title']);
        expect(onChangeUrl.calls[0].arguments).toEqual(['https://example.com/other']);
    });

    it('renders layer error alert in view mode', () => {
        const SERVICE = {
            type: 'csw',
            url: 'http://sample.service/catalog',
            title: 'csw'
        };
        ReactDOM.render(<Catalog
            services={{ csw: SERVICE }}
            selectedService="csw"
            selectedFormat="csw"
            mode="view"
            layerError
        />, document.getElementById('container'));

        const alertNode = document.querySelector('.alert.alert-danger');
        expect(alertNode).toBeTruthy();
    });

    it('renders the resolved catalog loading error in view mode', () => {
        const SERVICE = {
            type: 'csw',
            url: 'http://sample.service/catalog',
            title: 'csw'
        };
        const renderCatalog = (loadingError) => ReactDOM.render(<Catalog
            services={{ csw: SERVICE }}
            selectedService="csw"
            selectedFormat="csw"
            mode="view"
            loadingError={loadingError}
        />, document.getElementById('container'));
        const getAlertMessage = () => document.querySelector('.alert.alert-danger span').textContent;

        renderCatalog({ message: 'catalog.errors.serviceUnavailable', status: 401 });
        expect(getAlertMessage()).toBe('catalog.errors.unauthorized');

        renderCatalog({ message: 'catalog.errors.serviceUnavailable', status: 403 });
        expect(getAlertMessage()).toBe('catalog.errors.forbidden');

        renderCatalog({ message: 'catalog.errors.serviceUnavailable', status: 500 });
        expect(getAlertMessage()).toBe('catalog.errors.http');

        renderCatalog({ message: 'catalog.errors.serviceUnavailable' });
        expect(getAlertMessage()).toBe('catalog.errors.serviceUnavailable');

        renderCatalog({ message: 'OGC exception detail' });
        expect(getAlertMessage()).toBe('OGC exception detail');

        renderCatalog('legacy catalog error');
        expect(getAlertMessage()).toBe('legacy catalog error');
    });

    it('renders no records matched message section', () => {
        const SERVICE = {
            type: 'csw',
            url: 'http://sample.service/catalog',
            title: 'csw'
        };
        ReactDOM.render(<Catalog
            services={{ csw: SERVICE }}
            selectedService="csw"
            selectedFormat="csw"
            mode="view"
            result={{ numberOfRecordsMatched: 0 }}
        />, document.getElementById('container'));

        const emptySection = document.querySelector('._padding-sm');
        expect(emptySection).toBeTruthy();
    });

    it('hides catalog selector when showCatalogSelector is false', () => {
        const SERVICE = {
            type: 'csw',
            url: 'http://sample.service/catalog',
            title: 'csw'
        };
        ReactDOM.render(<Catalog
            services={{ csw: SERVICE }}
            selectedService="csw"
            selectedFormat="csw"
            mode="view"
            showCatalogSelector={false}
        />, document.getElementById('container'));

        expect(document.querySelector('.ms-catalog-service-select')).toBeFalsy();
    });

    it('handles back button click in edit mode', () => {
        const SERVICE = {
            type: 'csw',
            url: 'http://sample.service/catalog',
            title: 'csw'
        };
        const actions = {
            onChangeCatalogMode: () => {}
        };
        const spyOnChangeMode = expect.spyOn(actions, 'onChangeCatalogMode');

        ReactDOM.render(<Catalog
            services={{ csw: SERVICE }}
            selectedService="csw"
            mode="edit"
            onChangeCatalogMode={actions.onChangeCatalogMode}
        />, document.getElementById('container'));

        const buttons = document.querySelectorAll('button');
        expect(buttons.length).toBeGreaterThan(0);
        TestUtils.Simulate.click(buttons[0]);

        expect(spyOnChangeMode).toHaveBeenCalled();
        expect(spyOnChangeMode.calls[0].arguments[0]).toBe('view');
        expect(spyOnChangeMode.calls[0].arguments[1]).toBe(false);
    });

    it('triggers search on geonode autoload service', (done) => {
        const SERVICE = {
            type: 'geonode',
            url: 'http://sample.service/geonode',
            title: 'GeoNode',
            autoload: true
        };
        ReactDOM.render(<Catalog
            services={{ geonode: SERVICE }}
            selectedService="geonode"
            selectedFormat="geonode"
            onSearch={(props) => {
                expect(props).toEqual({
                    format: 'geonode',
                    url: 'http://sample.service/geonode',
                    startPosition: 1,
                    maxRecords: 12,
                    text: '',
                    options: {
                        filters: {},
                        sort: '-date',
                        service: SERVICE
                    }
                });
                done();
            }}
        />, document.getElementById('container'));
    });

    it('shows filter and sort controls for geonode', () => {
        const SERVICE = {
            type: 'geonode',
            url: 'http://sample.service/geonode',
            title: 'GeoNode'
        };
        ReactDOM.render(<Catalog
            services={{ geonode: SERVICE }}
            selectedService="geonode"
            selectedFormat="geonode"
            mode="view"
            result={{ numberOfRecordsMatched: 1 }}
            records={[{ identifier: 'geo-1', title: 'Geo Layer', references: [] }]}
            selected={[]}
            layers={[]}
            loadingLayers={[]}
            onSelect={() => {}}
            onAddSelected={() => {}}
            onAddLayer={() => {}}
        />, document.getElementById('container'));

        expect(document.querySelector('.glyphicon-filter')).toBeTruthy();
        expect(document.querySelector('#sort-dropdown')).toBeTruthy();
    });

    it('does not show sort control for csw service', () => {
        const SERVICE = {
            type: 'csw',
            url: 'http://sample.service/catalog',
            title: 'csw'
        };
        ReactDOM.render(<Catalog
            services={{ csw: SERVICE }}
            selectedService="csw"
            selectedFormat="csw"
            mode="view"
            result={{ numberOfRecordsMatched: 1 }}
            records={[{ identifier: 'csw-1', title: 'Catalog Layer', references: [] }]}
            selected={[]}
            layers={[]}
            loadingLayers={[]}
            onSelect={() => {}}
            onAddSelected={() => {}}
            onAddLayer={() => {}}
        />, document.getElementById('container'));

        expect(document.querySelector('#sort-dropdown')).toBeFalsy();
    });

    it('sets data-ms-id on the root', () => {
        ReactDOM.render(<Catalog
            services={{ csw: { type: 'csw', url: 'http://sample.service/catalog', title: 'csw' } }}
            selectedService="csw"
            selectedFormat="csw"
        />, document.getElementById('container'));
        const root = document.querySelector('[data-ms-id="catalog-panel"]');
        expect(root).toExist();
        expect(root.classList.contains('ms-catalog')).toBe(true);
    });
});

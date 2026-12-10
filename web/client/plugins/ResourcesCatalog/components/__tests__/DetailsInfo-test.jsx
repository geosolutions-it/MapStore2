
/*
 * Copyright 2025, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import React from 'react';
import ReactDOM from 'react-dom';
import expect from 'expect';
import DetailsInfo from '../DetailsInfo';
import { waitFor } from '@testing-library/react';
import { Simulate } from 'react-dom/test-utils';

describe('DetailsInfo component', () => {
    beforeEach((done) => {
        document.body.innerHTML = '<div id="container"></div>';
        setTimeout(done);
    });
    afterEach((done) => {
        ReactDOM.unmountComponentAtNode(document.getElementById('container'));
        document.body.innerHTML = '';
        setTimeout(done);
    });
    it('should render with default', () => {
        ReactDOM.render(<DetailsInfo />, document.getElementById('container'));
        const detailsInfo = document.querySelector('.ms-details-info');
        expect(detailsInfo).toBeTruthy();
    });
    it('should render tabs items', (done) => {
        ReactDOM.render(<DetailsInfo
            tabs={[
                {
                    type: 'tab',
                    id: 'info',
                    labelId: 'Info',
                    items: [
                        {
                            type: 'text',
                            labelId: 'Name',
                            value: 'Resource Name'
                        }
                    ]
                }
            ]}
        />, document.getElementById('container'));
        const detailsInfo = document.querySelector('.ms-details-info');
        expect(detailsInfo).toBeTruthy();
        waitFor(() => document.querySelector('.ms-details-info-fields'))
            .then(() => {
                const detailsInfoFields = document.querySelectorAll('.ms-details-info-fields');
                expect(detailsInfoFields.length).toBe(1);
                expect(detailsInfoFields[0].innerText).toBe('Name\nResource Name');
                done();
            })
            .catch(done);
    });
    it('should allow editing of editable fields and trigger onChange (text)', (done) => {
        ReactDOM.render(<DetailsInfo
            editing
            tabs={[
                {
                    type: 'tab',
                    id: 'info',
                    labelId: 'Info',
                    items: [
                        {
                            type: 'text',
                            editable: true,
                            labelId: 'Name',
                            path: 'name',
                            value: 'Resource Name'
                        }
                    ]
                }
            ]}
            onChange={(value) => {
                try {
                    expect(value).toEqual({ name: 'Resource' });
                } catch (e) {
                    done(e);
                }
                done();
            }}
        />, document.getElementById('container'));
        const detailsInfo = document.querySelector('.ms-details-info');
        expect(detailsInfo).toBeTruthy();
        waitFor(() => document.querySelector('.ms-details-info-fields'))
            .then(() => {
                const input = document.querySelector('input');
                Simulate.change(input, { target: { value: 'Resource' }});
            })
            .catch(done);
    });
    it('should allow editing of editable fields and trigger onChange (boolean)', (done) => {
        ReactDOM.render(<DetailsInfo
            editing
            tabs={[
                {
                    type: 'tab',
                    id: 'info',
                    labelId: 'Info',
                    items: [
                        {
                            type: 'boolean',
                            editable: true,
                            labelId: 'Advertised',
                            path: 'advertised',
                            value: false
                        }
                    ]
                }
            ]}
            onChange={(value) => {
                try {
                    expect(value).toEqual({ advertised: true });
                } catch (e) {
                    done(e);
                }
                done();
            }}
        />, document.getElementById('container'));
        const detailsInfo = document.querySelector('.ms-details-info');
        expect(detailsInfo).toBeTruthy();
        waitFor(() => document.querySelector('.ms-details-info-fields'))
            .then(() => {
                const input = document.querySelector('input');
                Simulate.change(input, { target: { checked: true }});
            })
            .catch(done);
    });
    it('should render tabs items and test onSelectTab', (done) => {
        ReactDOM.render(<DetailsInfo
            editing
            tabs={[
                {
                    type: 'tab',
                    id: 'info',
                    labelId: 'Info',
                    items: [
                        {
                            type: 'boolean',
                            editable: true,
                            labelId: 'Advertised',
                            path: 'advertised',
                            value: false
                        }
                    ]
                },
                {
                    type: 'tab',
                    id: 'info2',
                    labelId: 'Info2',
                    items: [
                        {
                            type: 'text',
                            editable: true,
                            labelId: 'Name',
                            path: 'name',
                            value: 'Resource Name'
                        }
                    ]
                }
            ]}
            onSelectTab={(tab) => {
                try {
                    expect(tab).toEqual('info');
                } catch (e) {
                    done(e);
                }
                done();
            }}
            selectedTab="info2"
        />, document.getElementById('container'));
        const detailsInfo = document.querySelector('.ms-details-info');
        expect(detailsInfo).toBeTruthy();
        const tabLink = document.querySelector('.ms-details-info li a');
        Simulate.click(tabLink);
    });

    it('should not render an href that can not be used as a link target', () => {
        ReactDOM.render(<DetailsInfo
            tabs={[{ type: 'tab', id: 'info', labelId: 'Info', items: [
                // eslint-disable-next-line no-script-url
                { type: 'link', label: 'Label', href: 'javascript:void(0)', value: 'value' }
            ] }]}
            selectedTab="info"
        />, document.getElementById('container'));
        expect(document.querySelectorAll('a[href^="javascript:"]').length).toBe(0);
    });
    it('should render field values with column direction when value is an array', (done) => {
        ReactDOM.render(<DetailsInfo
            selectedTab="info"
            tabs={[{
                type: 'tab',
                id: 'info',
                labelId: 'Info',
                items: [{
                    type: 'link',
                    labelId: 'Links',
                    value: [
                        { href: '#link1', value: 'Link 1' },
                        { href: '#link2', value: 'Link 2' }
                    ],
                    direction: 'column'
                }]
            }]}
        />, document.getElementById('container'));
        waitFor(() => document.querySelector('.ms-details-info-field .ms-flex-fill ._flex-column'))
            .then(() => {
                expect(document.querySelector('.ms-details-info-field._flex-column')).toBeFalsy();
                done();
            })
            .catch(done);
    });
    describe('sanitization', () => {
        it('removes script tags from an html field value', () => {
            window.__detailsInfoScript = undefined;
            ReactDOM.render(<DetailsInfo
                tabs={[{ type: 'tab', id: 'info', labelId: 'Info', items: [
                    { type: 'html', value: '<p>content</p><script>window.__detailsInfoScript = true</script>' }
                ] }]}
                selectedTab="info"
            />, document.getElementById('container'));
            expect(window.__detailsInfoScript).toBe(undefined);
            expect(document.body.innerHTML.indexOf('<script')).toBe(-1);
        });
    });
    it('should render data-ms-id on field label link and value', (done) => {
        ReactDOM.render(<DetailsInfo
            tabs={[
                {
                    type: 'tab',
                    id: 'info',
                    labelId: 'Info',
                    items: [
                        {
                            type: 'text',
                            style: 'label',
                            label: 'Link',
                            href: '/link',
                            dataMsId: 'field-link'
                        },
                        {
                            type: 'text',
                            labelId: 'Name',
                            value: 'Resource Name',
                            dataMsId: 'field-name'
                        }
                    ]
                }
            ]}
        />, document.getElementById('container'));
        const container = document.getElementById('container');
        waitFor(() => container.querySelector('.ms-details-info-fields'))
            .then(() => {
                const link = container.querySelector('[data-ms-id="field-link"]');
                expect(link).toExist();
                expect(link.tagName).toBe('A');
                expect(link.getAttribute('href')).toBe('/link');
                const value = container.querySelector('[data-ms-id="field-name"]');
                expect(value).toExist();
                expect(value.innerText).toBe('Resource Name');
                done();
            })
            .catch(done);
    });
    it('should render default tab data-ms-id', (done) => {
        ReactDOM.render(<DetailsInfo
            tabs={[
                {
                    type: 'tab',
                    id: 'info',
                    labelId: 'Info',
                    items: [{ type: 'text', labelId: 'Name', value: 'Resource Name' }]
                }
            ]}
        />, document.getElementById('container'));
        const container = document.getElementById('container');
        waitFor(() => container.querySelector('[data-ms-id="resource-details-tab-info-content"]'))
            .then(() => {
                const title = container.querySelector('[data-ms-id="resource-details-tab-info"]');
                expect(title).toExist();
                expect(title.tagName).toBe('SPAN');
                expect(title.innerText).toBe('Info');
                const content = container.querySelector('[data-ms-id="resource-details-tab-info-content"]');
                expect(content.querySelector('.ms-details-info-fields')).toExist();
                done();
            })
            .catch(done);
    });
    it('should render custom tab data-ms-id', (done) => {
        ReactDOM.render(<DetailsInfo
            tabs={[
                {
                    type: 'tab',
                    id: 'info',
                    labelId: 'Info',
                    dataMsId: 'custom',
                    items: [{ type: 'text', labelId: 'Name', value: 'Resource Name' }]
                }
            ]}
        />, document.getElementById('container'));
        const container = document.getElementById('container');
        waitFor(() => container.querySelector('[data-ms-id="custom-content"]'))
            .then(() => {
                expect(container.querySelector('[data-ms-id="custom"]')).toExist();
                expect(container.querySelector('[data-ms-id="resource-details-tab-info"]')).toNotExist();
                done();
            })
            .catch(done);
    });
});

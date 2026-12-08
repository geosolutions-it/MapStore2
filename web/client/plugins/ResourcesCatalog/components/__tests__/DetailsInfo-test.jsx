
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
    it('should render data-ms-id attributes for tabs and fields', (done) => {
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
                            value: 'Resource Name',
                            dataMsId: 'resource-details-name'
                        },
                        {
                            type: 'link',
                            style: 'label',
                            labelId: 'Link',
                            href: '/',
                            dataMsId: 'resource-details-link'
                        }
                    ]
                },
                {
                    type: 'tab',
                    id: 'info2',
                    dataMsId: 'custom-tab',
                    labelId: 'Info2',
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
        waitFor(() => expect(document.querySelector('[data-ms-id="resource-details-tab-info-content"]')).toBeTruthy())
            .then(() => {
                expect(document.querySelector('[data-ms-id="resource-details-tab-info"]').innerText).toBe('Info');
                expect(document.querySelector('[data-ms-id="custom-tab"]').innerText).toBe('Info2');
                expect(document.querySelector('[data-ms-id="resource-details-name"]').innerText).toBe('Resource Name');
                expect(document.querySelector('[data-ms-id="resource-details-link"]').tagName).toBe('A');
                expect(document.querySelector('[data-ms-id="resource-details-tab-info-content"] [data-ms-id="resource-details-fields"]').tagName).toBe('DIV');
                expect(document.querySelector('[datamsid]')).toBe(null);
                done();
            })
            .catch(done);
    });
});


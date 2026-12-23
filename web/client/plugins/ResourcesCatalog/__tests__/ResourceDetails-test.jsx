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
import MockAdapter from 'axios-mock-adapter';
import { MemoryRouter } from 'react-router';
import { act, Simulate } from 'react-dom/test-utils';
import { waitFor } from '@testing-library/react';

import axios from '../../../libs/ajax';
import ResourceDetailsPlugin from '../ResourceDetails';
import save from '../reducers/save';
import { updateSelectedResource } from '../actions/resources';
import { getPluginForTest } from '../../__tests__/pluginsTestUtils';

const getButton = (glyph) => document.querySelector(`.ms-details-header-info .glyphicon-${glyph}`)?.closest('button');

describe('ResourceDetails Plugin', () => {
    let mockAxios;

    beforeEach((done) => {
        mockAxios = new MockAdapter(axios);
        document.body.innerHTML = '<div id="container"></div>';
        setTimeout(done);
    });

    afterEach((done) => {
        mockAxios.restore();
        ReactDOM.unmountComponentAtNode(document.getElementById("container"));
        document.body.innerHTML = '';
        setTimeout(done);
    });

    // renders the panel in the homepage, removes the only permission of the user and saves
    const saveWithoutPermissions = () => {
        const resource = {
            id: 1,
            name: 'Map',
            canEdit: true,
            category: { name: 'MAP' },
            permissions: [{ canRead: true, canWrite: true, group: { id: 10, groupName: 'G1' } }]
        };
        const { Plugin, store } = getPluginForTest(ResourceDetailsPlugin, {
            router: { location: { search: '' } },
            security: { user: { id: 2, name: 'user', role: 'USER' } },
            resources: {
                showDetails: true,
                initialSelectedResource: resource,
                selectedResource: resource
            }
        }, undefined, [], { save, router: (state = {}) => state });
        act(() => {
            ReactDOM.render(<MemoryRouter><Plugin /></MemoryRouter>, document.getElementById("container"));
        });
        Simulate.click(getButton('edit'));
        act(() => {
            store.dispatch(updateSelectedResource({ permissions: [] }));
        });
        return waitFor(() => expect(getButton('floppy-disk').disabled).toBe(false))
            .then(() => {
                Simulate.click(getButton('floppy-disk'));
                return store;
            });
    };

    it('should close the panel and refresh the resources if the user cannot access the resource after saving', (done) => {
        let saved = false;
        mockAxios.onPut().reply(200);
        mockAxios.onPost(/resource\/1\/permissions/).reply(() => {
            saved = true;
            return [200];
        });
        mockAxios.onGet().reply(() => saved ? [403] : [200, {}]);
        saveWithoutPermissions()
            .then(store => waitFor(() => {
                const { resources } = store.getState();
                expect(saved).toBe(true);
                expect(resources.showDetails).toBe(false);
                expect(resources.selectedResource).toBe(null);
                expect(resources.search.refresh).toBe(true);
                expect(store.getState().save.pendingChanges).toEqual({});
                expect(document.querySelector('.modal-dialog')).toBeFalsy();
            }))
            .then(() => done())
            .catch(done);
    });

    it('should keep the panel open with an error if the permissions are not saved', (done) => {
        mockAxios.onPut().reply(200);
        mockAxios.onPost(/resource\/1\/permissions/).reply(403);
        mockAxios.onGet().reply(200, {});
        saveWithoutPermissions()
            .then(store => waitFor(() => {
                expect(document.querySelector('.alert-danger')).toBeTruthy();
                expect(store.getState().resources.showDetails).toBe(true);
                expect(store.getState().save.pendingChanges).toEqual({ permissions: [] });
            }))
            .then(() => done())
            .catch(done);
    });
});

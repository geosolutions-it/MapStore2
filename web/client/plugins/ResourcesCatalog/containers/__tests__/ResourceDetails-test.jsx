/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import React from 'react';
import expect from 'expect';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import ResourceDetails from '../ResourceDetails';

const resource = { id: '1', name: 'Map', canEdit: true };
const resourcesGridId = 'catalog';
const forbidden = { status: 403 };

describe('ResourceDetails container', () => {
    afterEach(cleanup);

    [
        { description: 'closes and refreshes when a successful save makes the resource unreadable', readable: false },
        { description: 'refreshes and keeps the panel open when the resource remains readable', readable: true }
    ].forEach(({ description, readable }) => {
        it(description, async() => {
            const onClose = expect.createSpy();
            const onSearch = expect.createSpy();
            const onSelect = expect.createSpy();
            const updateRequest = expect.createSpy().andReturn(Promise.resolve(resource.id));
            const savedResource = { ...resource, name: 'Updated map' };
            const setRequest = expect.createSpy().andCall(() => readable
                ? Promise.resolve(savedResource)
                : Promise.reject(forbidden));
            const { container } = render(<ResourceDetails
                user={{ id: '2' }}
                resource={resource}
                resourcesGridId={resourcesGridId}
                resourceInfo={{ initialResource: resource, resource: savedResource }}
                pendingChanges={{ name: savedResource.name }}
                location={{ search: '' }}
                editing
                setEditing={() => {}}
                setError={() => {}}
                updateRequest={updateRequest}
                setRequest={setRequest}
                onClose={onClose}
                onSearch={onSearch}
                onSelect={onSelect}
            />);

            fireEvent.click(container.querySelector('.ms-details-header-info button:has(.glyphicon-floppy-disk)'));
            await waitFor(() => expect(onSearch).toHaveBeenCalledWith({ refresh: true }, resourcesGridId));
            expect(updateRequest.calls.length).toBe(1);
            expect(setRequest.calls.length).toBe(1);
            if (readable) {
                expect(onSelect).toHaveBeenCalledWith(savedResource, resourcesGridId);
                expect(onClose).toNotHaveBeenCalled();
            } else {
                expect(onClose).toHaveBeenCalledWith(true);
                expect(onSelect).toNotHaveBeenCalled();
            }
        });
    });

    [
        { description: 'the homepage' },
        { description: 'a viewer', resourceType: 'MAP' }
    ].forEach(({ description, resourceType }) => {
        it(`keeps the panel open after a forbidden first load in ${description}`, async() => {
            const onClose = expect.createSpy();
            const onSearch = expect.createSpy();
            const setRequest = expect.createSpy().andCall(() => Promise.reject(forbidden));
            const { container } = render(<ResourceDetails
                user={{ id: '2' }}
                resource={{ id: resource.id, name: resource.name }}
                resourceType={resourceType}
                resourcesGridId={resourcesGridId}
                location={{ search: '' }}
                setRequest={setRequest}
                onClose={onClose}
                onSearch={onSearch}
            />);

            await waitFor(() => {
                expect(setRequest.calls.length).toBe(1);
                expect(container.querySelector('.ms-spinner')).toBe(null);
            });
            expect(onClose).toNotHaveBeenCalled();
            expect(onSearch).toNotHaveBeenCalled();
        });
    });
});

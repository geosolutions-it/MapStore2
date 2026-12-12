/*
 * Copyright 2024, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import React from 'react';
import ReactDOM from 'react-dom';
import useRequestResource from '../useRequestResource';
import expect from 'expect';
import { act, Simulate } from 'react-dom/test-utils';

const Component = ({ newResource, ...props }) => {
    const {
        update,
        updating
    } = useRequestResource(props);
    return <button className={updating ? 'updating' : ''} onClick={() => update(newResource)}></button>;
};

describe('useRequestResource', () => {
    beforeEach((done) => {
        document.body.innerHTML = '<div id="container"></div>';
        setTimeout(done);
    });

    afterEach((done) => {
        ReactDOM.unmountComponentAtNode(document.getElementById("container"));
        document.body.innerHTML = '';
        setTimeout(done);
    });
    it('should trigger the setRequest on mount if resource is undefined', (done) => {
        ReactDOM.render(<Component
            resourceId="01"
            setRequest={() => Promise.resolve({ id: '01' })}
            onSetSuccess={(resource) => {
                expect(resource.id).toBe('01');
                done();
            }}
        />, document.getElementById("container"));
    });
    it('should trigger the updateRequest clicking the custom button', (done) => {
        act(() => {
            ReactDOM.render(<Component
                resourceId="01"
                setRequest={() => Promise.resolve({ id: '01' })}
                updateRequest={() => new Promise((resolve) => setTimeout(() => resolve({ id: '01' }), 5))}
                onUpdateStart={() => {
                    setTimeout(() => {
                        expect(document.querySelector('.updating')).toBeTruthy();
                    });
                }}
                onUpdateSuccess={() => {
                    done();
                }}
            />, document.getElementById("container"));
        });
        Simulate.click(document.querySelector('button'));
    });

    it('should identify a forbidden reload after a successful save', (done) => {
        const forbidden = { status: 403 };
        const onUpdateSuccess = expect.createSpy();
        ReactDOM.render(<Component
            resourceId="01"
            resource={{ id: '01', canEdit: true }}
            setRequest={() => Promise.reject(forbidden)}
            updateRequest={() => Promise.resolve('01')}
            onUpdateSuccess={onUpdateSuccess}
            onUpdateError={done}
            onSetError={(error, isUpdate) => {
                try {
                    expect(error).toBe(forbidden);
                    expect(isUpdate).toBe(true);
                    expect(onUpdateSuccess).toHaveBeenCalled();
                    done();
                } catch (e) {
                    done(e);
                }
            }}
        />, document.getElementById('container'));
        Simulate.click(document.querySelector('button'));
    });

    it('should report a forbidden save as an update error without reloading', (done) => {
        const forbidden = { status: 403 };
        const setRequest = expect.createSpy();
        ReactDOM.render(<Component
            resourceId="01"
            resource={{ id: '01', canEdit: true }}
            setRequest={setRequest}
            updateRequest={() => Promise.reject(forbidden)}
            onUpdateSuccess={() => done(new Error('The save should fail'))}
            onUpdateError={(error) => {
                try {
                    expect(error).toBe(forbidden);
                    expect(setRequest).toNotHaveBeenCalled();
                    done();
                } catch (e) {
                    done(e);
                }
            }}
        />, document.getElementById('container'));
        Simulate.click(document.querySelector('button'));
    });
});
